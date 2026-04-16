const mqtt = require('mqtt');

function initMqtt({ mqttUrl, topic, onMessage, logger = console }) {
  const client = mqtt.connect(mqttUrl);

  client.on('connect', () => {
    logger.log(`[MQTT] Connected to ${mqttUrl}`);
    client.subscribe(topic, (err) => {
      if (err) logger.error('[MQTT] Subscribe error', err.message);
      else logger.log(`[MQTT] Subscribed to ${topic}`);
    });
  });

  client.on('message', (incomingTopic, data) => {
    if (incomingTopic !== topic) return;
    try {
      onMessage(JSON.parse(data.toString()));
    } catch (err) {
      logger.error('[MQTT] Invalid payload', err.message);
    }
  });

  return client;
}

module.exports = { initMqtt };
