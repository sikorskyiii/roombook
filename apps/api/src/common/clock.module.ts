import { DynamicModule, Global, Module } from '@nestjs/common';
import { Clock } from './clock';

@Global()
@Module({})
export class ClockModule {
  static register(token: symbol, clock: Clock): DynamicModule {
    return {
      module: ClockModule,
      providers: [{ provide: token, useValue: clock }],
      exports: [token],
    };
  }
}
