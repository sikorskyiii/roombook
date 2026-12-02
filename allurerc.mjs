import { defineConfig } from 'allure';

export default defineConfig({
  name: 'RoomBook — тестовий звіт',
  output: './allure-report',
  plugins: {
    awesome: {
      options: {
        reportName: 'RoomBook — тестовий звіт',
        reportLanguage: 'uk',
        groupBy: ['epic', 'parentSuite', 'suite'],
      },
    },
  },
});
