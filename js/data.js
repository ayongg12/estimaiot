/* data.js — Katalog komponen IoT default & daftar kategori.
   Harga dalam Rupiah, merupakan estimasi pasaran dan dapat disesuaikan. */

const KATEGORI = [
  "Mikrokontroler",
  "Sensor",
  "Aktuator & Output",
  "Display",
  "Konektivitas & Modul",
  "Catu Daya",
  "Pendukung"
];

const KATALOG_DEFAULT = [
  // Mikrokontroler
  { nama: "ESP32 DevKit V1", kategori: "Mikrokontroler", harga: 65000 },
  { nama: "ESP8266 NodeMCU", kategori: "Mikrokontroler", harga: 40000 },
  { nama: "Arduino Uno R3", kategori: "Mikrokontroler", harga: 95000 },
  { nama: "Arduino Nano", kategori: "Mikrokontroler", harga: 55000 },
  { nama: "Raspberry Pi Pico", kategori: "Mikrokontroler", harga: 55000 },
  // Sensor
  { nama: "Sensor DHT22 (Suhu & Kelembapan)", kategori: "Sensor", harga: 35000 },
  { nama: "Sensor DHT11", kategori: "Sensor", harga: 15000 },
  { nama: "Sensor Ultrasonik HC-SR04", kategori: "Sensor", harga: 12000 },
  { nama: "Sensor Gerak PIR HC-SR501", kategori: "Sensor", harga: 15000 },
  { nama: "Sensor Gas/Asap MQ-2", kategori: "Sensor", harga: 18000 },
  { nama: "Sensor Hujan (Rain Drop)", kategori: "Sensor", harga: 8000 },
  { nama: "Sensor Cahaya LDR Module", kategori: "Sensor", harga: 5000 },
  { nama: "Sensor Kelembapan Tanah (Soil Moisture)", kategori: "Sensor", harga: 10000 },
  { nama: "Load Cell + HX711", kategori: "Sensor", harga: 30000 },
  { nama: "Sensor Detak Jantung MAX30100", kategori: "Sensor", harga: 45000 },
  // Aktuator & Output
  { nama: "Modul Relay 1 Channel", kategori: "Aktuator & Output", harga: 12000 },
  { nama: "Modul Relay 4 Channel", kategori: "Aktuator & Output", harga: 30000 },
  { nama: "Servo SG90", kategori: "Aktuator & Output", harga: 18000 },
  { nama: "Motor DC + Driver L298N", kategori: "Aktuator & Output", harga: 35000 },
  { nama: "Buzzer", kategori: "Aktuator & Output", harga: 3000 },
  { nama: "LED (10 pcs)", kategori: "Aktuator & Output", harga: 5000 },
  // Display
  { nama: "LCD 16x2 + Modul I2C", kategori: "Display", harga: 35000 },
  { nama: "OLED 0.96 inch", kategori: "Display", harga: 30000 },
  // Konektivitas & Modul
  { nama: "Modul GSM SIM800L", kategori: "Konektivitas & Modul", harga: 55000 },
  { nama: "Modul RFID RC522", kategori: "Konektivitas & Modul", harga: 20000 },
  { nama: "Modul Bluetooth HC-05", kategori: "Konektivitas & Modul", harga: 35000 },
  { nama: "Modul RTC DS3231", kategori: "Konektivitas & Modul", harga: 15000 },
  { nama: "Modul MicroSD Card", kategori: "Konektivitas & Modul", harga: 12000 },
  // Catu Daya
  { nama: "Adaptor 5V 2A", kategori: "Catu Daya", harga: 25000 },
  { nama: "Step Down LM2596", kategori: "Catu Daya", harga: 10000 },
  { nama: "Baterai 18650 + Holder", kategori: "Catu Daya", harga: 35000 },
  { nama: "Modul Charger TP4056", kategori: "Catu Daya", harga: 7000 },
  // Pendukung
  { nama: "Breadboard", kategori: "Pendukung", harga: 15000 },
  { nama: "Kabel Jumper (1 set)", kategori: "Pendukung", harga: 15000 },
  { nama: "PCB Bolong", kategori: "Pendukung", harga: 8000 },
  { nama: "Header Pin", kategori: "Pendukung", harga: 5000 }
];
