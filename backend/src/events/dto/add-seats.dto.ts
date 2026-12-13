import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

const parseSeats = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;
  const trimmedValue = value.trim();
  return trimmedValue === '' ? value : Number(trimmedValue);
};

export class AddSeatsDto {
  @Transform(parseSeats)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  seats!: number;
}
