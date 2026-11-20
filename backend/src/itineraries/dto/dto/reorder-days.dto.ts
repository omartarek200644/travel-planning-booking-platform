import { ArrayNotEmpty, ArrayUnique, IsArray, IsMongoId } from 'class-validator';

export class ReorderDaysDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsMongoId({ each: true })
  dayIds: string[];
}
