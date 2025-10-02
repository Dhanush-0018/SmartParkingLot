#include <WiFi.h>
#include <WebServer.h>

#define WIFI_SSID     "Dhanush"
#define WIFI_PASSWORD "dhanush123"

WebServer server(80);

// Define sensor pins
#define SLOT1_PIN  32   // GPIO32
#define SLOT2_PIN  33   // GPIO33
#define SLOT3_PIN  34   // GPIO34
#define SLOT4_PIN  35   // GPIO35

// Variables to store slot status
int slot1 = 0;
int slot2 = 0;
int slot3 = 0;
int slot4 = 0;

// --- helpers ---
void sendCors() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "Content-Type");
}

void sendNoCache() {
  server.sendHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  server.sendHeader("Pragma", "no-cache");
}

// --- handlers ---
void handleOptions() {                // CORS preflight
  sendCors();
  server.send(204);                   // No Content
}

void handleData() {                   // JSON payload
  // Build JSON string
  String json = "{";
  json += "\"slot1\":" + String(slot1) + ",";
  json += "\"slot2\":" + String(slot2) + ",";
  json += "\"slot3\":" + String(slot3) + ",";
  json += "\"slot4\":" + String(slot4);
  json += "}";

  // Send to frontend
  sendCors();
  sendNoCache();
  server.send(200, "application/json", json);

  // Print to Serial Monitor
  Serial.println("=== Parking Slot Status ===");
  Serial.print("Slot1: "); Serial.println(slot1 ? "Occupied" : "Free");
  Serial.print("Slot2: "); Serial.println(slot2 ? "Occupied" : "Free");
  Serial.print("Slot3: "); Serial.println(slot3 ? "Occupied" : "Free");
  Serial.print("Slot4: "); Serial.println(slot4 ? "Occupied" : "Free");
  Serial.println("==========================");
}

void handlePing() {                   // quick health check
  sendCors();
  sendNoCache();
  server.send(200, "text/plain", "pong");
}

void handleNotFound() {
  sendCors();
  sendNoCache();
  server.send(404, "application/json", R"({"error":"not found"})");
}

void setup() {
  Serial.begin(115200);
  WiFi.setSleep(false);               
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) { delay(300); Serial.print("."); }
  Serial.println("\nConnected!");
  Serial.print("ESP32 IP Address: ");
  Serial.println(WiFi.localIP());

  // Set sensor pins as input
  pinMode(SLOT1_PIN, INPUT);
  pinMode(SLOT2_PIN, INPUT);
  pinMode(SLOT3_PIN, INPUT);
  pinMode(SLOT4_PIN, INPUT);

  // HTTP routes
  server.on("/",        HTTP_GET,      handleData);
  server.on("/",        HTTP_OPTIONS,  handleOptions);
  server.on("/data",    HTTP_GET,      handleData);
  server.on("/data",    HTTP_OPTIONS,  handleOptions);
  server.on("/ping",    HTTP_GET,      handlePing);
  server.onNotFound(handleNotFound);

  server.begin();
  Serial.println("HTTP server started");
}

void loop() {
  server.handleClient();

  // Read real sensor states
  slot1 = digitalRead(SLOT1_PIN) == HIGH ? 0 : 1; // 1 = occupied, 0 = free
  slot2 = digitalRead(SLOT2_PIN) == HIGH ? 0 : 1;
  slot3 = digitalRead(SLOT3_PIN) == HIGH ? 0 : 1;
  slot4 = digitalRead(SLOT4_PIN) == HIGH ? 0 : 1;

  // Print status every 5 seconds
  static unsigned long lastPrint = 0;
  if (millis() - lastPrint > 5000) {
    Serial.println("=== Parking Slot Status ===");
    Serial.print("Slot1: "); Serial.println(slot1 ? "Occupied" : "Free");
    Serial.print("Slot2: "); Serial.println(slot2 ? "Occupied" : "Free");
    Serial.print("Slot3: "); Serial.println(slot3 ? "Occupied" : "Free");
    Serial.print("Slot4: "); Serial.println(slot4 ? "Occupied" : "Free");
    Serial.println("==========================");
    lastPrint = millis();
  }
}
