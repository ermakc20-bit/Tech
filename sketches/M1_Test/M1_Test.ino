#include <AFMotor.h>

AF_DCMotor motor1(1);
const uint8_t PWM_TEST = 38;
const unsigned long TEST_MS = 500;

void setup() {
  motor1.setSpeed(0);
  motor1.run(RELEASE);
  delay(2000);

  motor1.run(FORWARD);
  motor1.setSpeed(PWM_TEST);
  delay(TEST_MS);

  motor1.setSpeed(0);
  motor1.run(RELEASE);
}

void loop() {
  // Runs again only after reset or power cycle.
}
