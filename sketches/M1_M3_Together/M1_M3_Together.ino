#include <AFMotor.h>

AF_DCMotor motor1(1);
AF_DCMotor motor3(3);

const uint8_t PWM_TEST = 38;
const unsigned long TEST_MS = 500;

void stopBoth() {
  motor1.setSpeed(0);
  motor3.setSpeed(0);
  motor1.run(RELEASE);
  motor3.run(RELEASE);
}

void setup() {
  stopBoth();
  delay(2000);

  motor1.run(FORWARD);
  motor3.run(FORWARD);
  motor1.setSpeed(PWM_TEST);
  motor3.setSpeed(PWM_TEST);
  delay(TEST_MS);

  stopBoth();
}

void loop() {
  // Runs again only after reset or power cycle.
}
