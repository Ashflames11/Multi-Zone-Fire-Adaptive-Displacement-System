#include <WiFi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// --- HARDWARE COMPONENT CONFIGURATION --- //

// OLED Display (I2C)
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1
#define OLED_SDA 21
#define OLED_SCL 22
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);

// Sensors
// Note: Flame and MQ2 sensors normally pull LOW when target is detected.
// We must verify active LOW vs HIGH during test. Active LOW is standard.
#define PIN_FLAME_DO 4
#define PIN_GAS_DO 5
#define PIN_GAS_AO 18

// --- NETWORK CONFIGURATION --- //
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// Local IP of your PC running the Node.js websocket backend
const char* websocket_server = "192.168.1.100";  
const uint16_t websocket_port = 8080;

WebSocketsClient webSocket;

// --- MULTI-ZONE SIMULATION CONFIGURATION --- //
const int TOTAL_ZONES = 9;
int currentLogicalZone = 1;

// Time tracking for zone cycles
unsigned long lastZoneSwitchTime = 0;
const unsigned long ZONE_SWITCH_INTERVAL_MS = 3000; // Change zone every 3 seconds

unsigned long lastSenseTime = 0;
const unsigned long SENSE_INTERVAL_MS = 1000;       // Sample sensors every 1 second

// --- SETUP --- //
void setup() {
  Serial.begin(115200);
  
  // 1. Initialize Sensor Pins
  pinMode(PIN_FLAME_DO, INPUT);
  pinMode(PIN_GAS_DO, INPUT);
  pinMode(PIN_GAS_AO, INPUT);

  // 2. Initialize OLED on custom I2C pins
  Wire.begin(OLED_SDA, OLED_SCL);
  if(!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) { 
    Serial.println(F("SSD1306 allocation failed"));
    for(;;); // Don't proceed, loop forever
  }
  
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 10);
  display.println("Connecting to WiFi...");
  display.display();

  // 3. Connect to WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  display.clearDisplay();
  display.setCursor(0, 10);
  display.println("WiFi Connected!");
  display.print("IP: ");
  display.println(WiFi.localIP());
  display.display();
  delay(1000);

  // 4. Setup WebSocket Client
  // Optional events:
  // webSocket.onEvent(webSocketEvent);
  webSocket.begin(websocket_server, websocket_port, "/");
  webSocket.setReconnectInterval(5000); // try every 5s if disconnected
}

// --- MAIN LOOP --- //
void loop() {
  webSocket.loop();
  
  unsigned long now = millis();

  // Switch virtual zone cyclically
  if (now - lastZoneSwitchTime >= ZONE_SWITCH_INTERVAL_MS) {
    currentLogicalZone++;
    if (currentLogicalZone > TOTAL_ZONES) {
      currentLogicalZone = 1;
    }
    lastZoneSwitchTime = now;
    updateDisplay("Scanning...");
  }

  // Sample and send sensor data for the CURRENT virtual zone
  if (now - lastSenseTime >= SENSE_INTERVAL_MS) {
    lastSenseTime = now;
    readAndTxSensors();
  }
}

// --- CORE FUNCTIONS --- //

void readAndTxSensors() {
  // Read digital states (Assumption: typical modules are Active LOW when fire/gas is present)
  int flameState = digitalRead(PIN_FLAME_DO);
  int gasStateDigital = digitalRead(PIN_GAS_DO);
  int gasAnalog = analogRead(PIN_GAS_AO);
  
  // Convert standard Active LOW to a logical boolean 
  // (1 = danger detected, 0 = no danger)
  bool isFlameDetected = (flameState == LOW);
  bool isGasDetected = (gasStateDigital == LOW);

  // Pack data in JSON
  StaticJsonDocument<200> doc;
  doc["type"] = "sensor_update";
  doc["zone"] = currentLogicalZone;
  doc["flame"] = isFlameDetected ? 1 : 0;
  doc["gas_digital"] = isGasDetected ? 1 : 0;
  doc["gas_analog"] = gasAnalog;
  
  // Decide overall 'fire' status logically:
  // For the prototype, either flame or heavy gas triggers fire alert.
  // We can refine logic later, backend will handle spread.
  bool fireAlert = isFlameDetected || isGasDetected;
  doc["fire_alert"] = fireAlert ? 1 : 0;

  // Serialize and send over websocket
  String jsonString;
  serializeJson(doc, jsonString);
  webSocket.sendTXT(jsonString);

  // Log to serial for debugging
  Serial.print("Zone: "); Serial.print(currentLogicalZone);
  Serial.print(" | Flame D: "); Serial.print(flameState);
  Serial.print(" | Gas D: "); Serial.print(gasStateDigital);
  Serial.print(" | Gas A: "); Serial.println(gasAnalog);

  // Update OLED with status
  String statusMsg = fireAlert ? "!! DANGER !!" : "All Clear";
  updateDisplay(statusMsg);
}

void updateDisplay(String statusMsg) {
  display.clearDisplay();
  
  // Top Banner
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println("Multi-Zone Evac Sys");
  display.drawLine(0, 10, 128, 10, SSD1306_WHITE);
  
  // Zone Info
  display.setTextSize(2);
  display.setCursor(0, 20);
  display.print("ZONE: ");
  display.println(currentLogicalZone);

  // Status Info
  display.setTextSize(1);
  display.setCursor(0, 50);
  
  // Simple check for Danger mode visually
  if (statusMsg == "!! DANGER !!") {
    // Invert colors to flash
    display.fillRect(0, 48, 128, 16, SSD1306_WHITE);
    display.setTextColor(SSD1306_BLACK);
  } else {
    display.setTextColor(SSD1306_WHITE);
  }
  
  display.println(statusMsg);
  
  // Reset colors for next render
  display.setTextColor(SSD1306_WHITE);
  
  display.display();
}

// Optional callback for handling messages FROM the backend 
// (e.g. backend telling ESP to flash specific alerts)
void webSocketEvent(WStype_t type, uint8_t * payload, size_t length) {
  switch(type) {
    case WStype_DISCONNECTED:
      Serial.println("[WSc] Disconnected!");
      break;
    case WStype_CONNECTED:
      Serial.printf("[WSc] Connected to url: %s\n", payload);
      break;
    case WStype_TEXT:
      Serial.printf("[WSc] get text: %s\n", payload);
      break;
  }
}
