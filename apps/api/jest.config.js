/** Unit-тести: швидкі, без БД, запускаються на кожен PR. */
module.exports = {
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.ts$': 'ts-jest' },
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'allure-jest/node',
  testEnvironmentOptions: {
    resultsDir: require('path').join(__dirname, '../../allure-results'),
    globalLabels: { epic: 'API · unit', layer: 'unit' },
  },
  collectCoverageFrom: [
    '**/*.ts',
    '!main.ts',
    '!**/*.module.ts',
    '!**/dto/**',
    '!**/*.decorator.ts',
  ],
  coverageDirectory: '../coverage/unit',
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
  coverageThreshold: {
    './src/bookings/booking-rules.service.ts': { branches: 90, lines: 95 },
  },
};
