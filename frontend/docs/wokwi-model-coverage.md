# Wokwi model coverage

Circuitra's active component browser is backed by the locally bundled `@wokwi/elements@1.9.2` package. The registry currently has 50 Wokwi model ID mappings, plus Circuitra's two custom breadboard sizes. This is not a claim that Wokwi Elements contains every part in the full Wokwi simulator catalogue. Only IDs listed here (plus the breadboards) are offered for new placements.

| Circuitra ID | Local display name | Wokwi custom element |
|---|---|---|
| `resistor` | Resistor | `wokwi-resistor` |
| `led` | LED | `wokwi-led` |
| `rgb-led` | RGB LED | `wokwi-rgb-led` |
| `push-button` | Push Button | `wokwi-pushbutton` |
| `board-arduino-uno` | Arduino Uno R3 | `wokwi-arduino-uno` |
| `board-arduino-mega` | Arduino Mega 2560 | `wokwi-arduino-mega` |
| `board-arduino-nano` | Arduino Nano | `wokwi-arduino-nano` |
| `board-esp32-devkit` | ESP32 DevKit | `wokwi-esp32-devkit-v1` |
| `board-nano-rp2040-connect` | Arduino Nano RP2040 Connect | `wokwi-nano-rp2040-connect` |
| `sensor-hc-sr04` | HC-SR04 Ultrasonic Sensor | `wokwi-hc-sr04` |
| `sensor-dht22` | DHT22 Temperature & Humidity | `wokwi-dht22` |
| `sensor-pir` | PIR Motion Sensor | `wokwi-pir-motion-sensor` |
| `sensor-photoresistor` | Photoresistor Module | `wokwi-photoresistor-sensor` |
| `sensor-ntc-temperature` | NTC Temperature Sensor Module | `wokwi-ntc-temperature-sensor` |
| `sensor-gas` | Gas Sensor Module | `wokwi-gas-sensor` |
| `sensor-flame` | Flame Sensor Module | `wokwi-flame-sensor` |
| `sensor-heartbeat` | Heartbeat Sensor | `wokwi-heart-beat-sensor` |
| `sensor-hx711` | HX711 Load Cell Amplifier | `wokwi-hx711` |
| `sensor-mpu6050` | MPU6050 IMU | `wokwi-mpu6050` |
| `sensor-big-sound` | Big Sound Sensor | `wokwi-big-sound-sensor` |
| `sensor-small-sound` | Small Sound Sensor | `wokwi-small-sound-sensor` |
| `servo-micro` | Micro Servo Motor | `wokwi-servo` |
| `motor-stepper` | Stepper Motor | `wokwi-stepper-motor` |
| `motor-biaxial-stepper` | Biaxial Stepper | `wokwi-biaxial-stepper` |
| `display-lcd-1602` | LCD 16×2 Display | `wokwi-lcd1602` |
| `display-lcd-2004` | LCD 20×4 Display | `wokwi-lcd2004` |
| `display-oled-i2c` | I²C OLED Display | `wokwi-ssd1306` |
| `display-ili9341` | ILI9341 TFT Display | `wokwi-ili9341` |
| `display-seven-segment` | 7-Segment Display | `wokwi-7segment` |
| `display-led-bar-graph` | LED Bar Graph | `wokwi-led-bar-graph` |
| `display-led-ring` | LED Ring | `wokwi-led-ring` |
| `display-neopixel` | NeoPixel LED | `wokwi-neopixel` |
| `display-neopixel-matrix` | NeoPixel Matrix | `wokwi-neopixel-matrix` |
| `potentiometer` | Potentiometer | `wokwi-potentiometer` |
| `slide-switch` | Slide Switch | `wokwi-slide-switch` |
| `input-dip-switch-8` | 8-Position DIP Switch | `wokwi-dip-switch-8` |
| `input-analog-joystick` | Analog Joystick | `wokwi-analog-joystick` |
| `input-membrane-keypad` | 4×4 Membrane Keypad | `wokwi-membrane-keypad` |
| `input-ir-receiver` | IR Receiver | `wokwi-ir-receiver` |
| `input-rotary-dialer` | Rotary Dialer | `wokwi-rotary-dialer` |
| `input-ky040` | KY-040 Rotary Encoder | `wokwi-ky-040` |
| `input-tilt-switch` | Tilt Switch | `wokwi-tilt-switch` |
| `storage-microsd` | MicroSD Card | `wokwi-microsd-card` |
| `rtc-ds1307` | DS1307 RTC Module | `wokwi-ds1307` |
| `buzzer-active` | Active Buzzer | `wokwi-buzzer` |
| `pushbutton-6mm` | 6 mm Push Button | `wokwi-pushbutton-6mm` |
| `slide-potentiometer` | Slide Potentiometer | `wokwi-slide-potentiometer` |
| `relay-module` | Relay Module | `wokwi-ks2e-m-dc5` |
| `board-franzininho` | Franzininho Board | `wokwi-franzininho` |
| `input-ir-remote` | IR Remote | `wokwi-ir-remote` |

Unsupported components from older saves are retained only as inactive project records; the editor shows an unavailable placeholder and doesn't invent visual geometry or pin positions for them. To add a part, first verify that the exact custom element exists in the installed Wokwi Elements version, then define its stable circuit ID, local pin metadata, and any required pin aliases.

