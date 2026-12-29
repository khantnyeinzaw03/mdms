import { IsUUID } from 'class-validator';

export class AssignRiderDto {
  @IsUUID('4')
  riderId!: string;
}
