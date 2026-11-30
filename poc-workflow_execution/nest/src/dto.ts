import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsDefined, IsIn, IsObject, IsOptional, IsString, ValidateNested } from 'class-validator';

export class TriggerDto {
  @ApiProperty()
  @IsString()
  service: string;

  @ApiProperty()
  @IsString()
  action: string;
}
export class NodeDto {
  @ApiProperty()
  @IsString()
  id: string;

  @ApiProperty()
  @IsString()
  type: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  service?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reaction?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  params?: Record<string, any>;
}
export class CheckDto {
  @ApiProperty()
  @IsString()
  ref: string;

  @ApiProperty({ enum: ['eq', 'neq', 'contains'] })
  @IsIn(['eq', 'neq', 'contains'])
  op: string;

  @ApiProperty()
  @IsDefined()
  value: any;
}
export class ConditionDto {
  @ApiProperty()
  @IsDefined()
  @ValidateNested()
  @Type(() => CheckDto)
  check: CheckDto;

  @ApiProperty({ type: [NodeDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NodeDto)
  then: NodeDto[];

  @ApiProperty({ type: [NodeDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NodeDto)
  else: NodeDto[];
}
export class WorkflowDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsDefined()
  @ValidateNested()
  @Type(() => TriggerDto)
  trigger: TriggerDto;

  @ApiProperty({ type: [NodeDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NodeDto)
  chain: NodeDto[];

  @ApiPropertyOptional({ type: ConditionDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ConditionDto)
  condition?: ConditionDto;
}
