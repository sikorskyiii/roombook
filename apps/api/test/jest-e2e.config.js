module.exports = {
  rootDir: '..',
  testRegex: 'test/.*\\.e2e-spec\\.ts$',
  transform: { '^.+\\.ts$': 'ts-jest' },
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'allure-jest/node',
  testEnvironmentOptions: {
    resultsDir: require('path').join(__dirname, '../../../allure-results'),
    globalLabels: { epic: 'API · integration', layer: 'api' },
  },
  setupFiles: ['<rootDir>/test/setup-env.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/**/*.spec.ts'],
  coverageDirectory: 'coverage/e2e',
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
  testTimeout: 30000,
};
