import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

const normalizeText = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateTaskCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(3000)
  @Transform(normalizeText)
  content: string;
}
