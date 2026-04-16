#include <WiFi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// --- HARDWARE COMPONENT CONFIGURATION --- //
#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1
#define OLED_SDA 21
#define OLED_SCL 22
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);

// Sensor Pins
#define PIN_FLAME_DO 4
#define PIN_GAS_DO 5
#define PIN_GAS_AO 18

// --- NETWORK CONFIGURATION --- //
const char* ssid = "Iqoo";         
const char* password = ""; 

// Type `ipconfig` in your PC terminal to find this local IP address
const char* websocket_server = "172.20.10.3";  
const uint16_t websocket_port = 8080;

WebSocketsClient webSocket;

// --- MULTI-ZONE SIMULATION CONFIGURATION --- //
const int TOTAL_ZONES = 9;
int currentLogicalZone = 1;

unsigned long lastZoneSwitchTime = 0;
const unsigned long ZONE_SWITCH_INTERVAL_MS = 3000; // Change zone display every 3 seconds

unsigned long lastSenseTime = 0;
const unsigned long SENSE_INTERVAL_MS = 1000;       // Sample sensors every 1 second

// --- FUNCTION PROTOTYPES --- //
void updateDisplay(String statusMsg);
void readAndTxSensors();

void setup() {
  Serial.begin(115200);
  
  pinMode(PIN_FLAME_DO, INPUT);
  pinMode(PIN_GAS_DO, INPUT);
  pinMode(PIN_GAS_AO, INPUT);

  Wire.begin(OLED_SDA, OLED_SCL);
  if(!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) { 
    Serial.println(F("SSD1306 allocation failed"));
    for(;;);
  }
  
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 10);
  display.println("Connecting to WiFi...");
  display.display();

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

  webSocket.begin(websocket_server, websocket_port, "/");
  webSocket.setReconnectInterval(5000);
}

void loop() {
  webSocket.loop();
  
  unsigned long now = millis();

  if (now - lastZoneSwitchTime >= ZONE_SWITCH_INTERVAL_MS) {
    currentLogicalZone++;
    if (currentLogicalZone > TOTAL_ZONES) {
      currentLogicalZone = 1;
    }
    lastZoneSwitchTime = now;
    updateDisplay("Scanning...");
  }

  if (now - lastSenseTime >= SENSE_INTERVAL_MS) {
    lastSenseTime = now;
    readAndTxSensors();
  }
}

void readAndTxSensors() {
  int flameState = digitalRead(PIN_FLAME_DO);
  int gasStateDigital = digitalRead(PIN_GAS_DO);
  int gasAnalog = analogRead(PIN_GAS_AO);
  
  bool isFlameDetected = (flameState == LOW);
  bool isGasDetected = (gasStateDigital == LOW);

  StaticJsonDocument<200> doc;
  doc["type"] = "sensor_update";
  doc["zone"] = currentLogicalZone;
  doc["flame"] = isFlameDetected ? 1 : 0;
  doc["gas_digital"] = isGasDetected ? 1 : 0;
  doc["gas_analog"] = gasAnalog;
  
  bool fireAlert = isFlameDetected || isGasDetected;
  doc["fire_alert"] = fireAlert ? 1 : 0;

  String jsonString;
  serializeJson(doc, jsonString);
  webSocket.sendTXT(jsonString);

  String statusMsg = fireAlert ? "!! DANGER !!" : "All Clear";
  updateDisplay(statusMsg);
}

void updateDisplay(String statusMsg) {
  display.clearDisplay();
  
  display.setTextSize(1);
  display.setCursor(0, 0);
  display.println("Multi-Zone Evac Sys");
  display.drawLine(0, 10, 128, 10, SSD1306_WHITE);
  
  display.setTextSize(2);
  display.setCursor(0, 20);
  display.print("ZONE: ");
  display.println(currentLogicalZone);

  display.setTextSize(1);
  display.setCursor(0, 50);
  
  if (statusMsg == "!! DANGER !!") {
    display.fillRect(0, 48, 128, 16, SSD1306_WHITE);
    display.setTextColor(SSD1306_BLACK);
  } else {
    display.setTextColor(SSD1306_WHITE);
  }
  
  display.println(statusMsg);
  display.setTextColor(SSD1306_WHITE);
  
  display.display();
}
