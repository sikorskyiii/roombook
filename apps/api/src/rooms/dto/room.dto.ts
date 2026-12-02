import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { IsIsoDateTimeWithOffset } from '../../common/iso-date-time.decorator';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class CreateRoomDto {
  @ApiProperty({ example: '301' })
  @IsString()
  @Length(1, 20)
  number!: string;

  @ApiProperty({ example: '5' })
  @IsString()
  @Length(1, 50)
  building!: string;

  @ApiProperty({ example: 30, minimum: 1, maximum: 500 })
  @IsInt()
  @Min(1)
  @Max(500)
  capacity!: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hasProjector?: boolean;
}

export class UpdateRoomDto extends PartialType(CreateRoomDto) {}

export class AvailableRoomsQuery {
  @ApiProperty({ example: '2030-03-05T08:00:00.000Z' })
  @IsIsoDateTimeWithOffset()
  startsAt!: string;

  @ApiProperty({ example: '2030-03-05T09:30:00.000Z' })
  @IsIsoDateTimeWithOffset()
  endsAt!: string;

  @ApiPropertyOptional({ example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minCapacity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  hasProjector?: boolean;
}

export class ScheduleQuery {
  @ApiPropertyOptional({ description: 'Початок періоду (за замовчуванням — зараз)' })
  @IsOptional()
  @IsIsoDateTimeWithOffset()
  from?: string;

  @ApiPropertyOptional({ description: 'Кінець періоду (за замовчуванням — +7 днів)' })
  @IsOptional()
  @IsIsoDateTimeWithOffset()
  to?: string;
}
