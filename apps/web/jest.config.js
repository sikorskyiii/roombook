const nextJest = require('next/jest');

const createJestConfig = nextJest({ dir: './' });

module.exports = createJestConfig({
  testEnvironment: 'allure-jest/jsdom',
  testEnvironmentOptions: {
    resultsDir: require('path').join(__dirname, '../../allure-results'),
    globalLabels: { epic: 'Web · component', layer: 'component' },
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  collectCoverageFrom: ['components/**/*.tsx', 'lib/**/*.ts'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
});
