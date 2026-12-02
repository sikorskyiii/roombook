import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { IsIsoDateTimeWithOffset } from '../../common/iso-date-time.decorator';

export class CreateBookingDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  roomId!: number;

  @ApiProperty({ example: '2030-03-05T08:00:00.000Z' })
  @IsIsoDateTimeWithOffset()
  startsAt!: string;

  @ApiProperty({ example: '2030-03-05T09:30:00.000Z' })
  @IsIsoDateTimeWithOffset()
  endsAt!: string;

  @ApiPropertyOptional({ example: 'Консультація з курсової' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  purpose?: string;
}
