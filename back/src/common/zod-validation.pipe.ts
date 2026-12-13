import { BadRequestException, PipeTransform } from "@nestjs/common";
import { z } from "zod";

//verify a received body follows a schema
//usage: @Body(new ZodValidationPipe(someSchema)) body: z.infer<typeof someSchema>
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: "Validation failed",
        errors: z.flattenError(result.error)
      });
    }
    return result.data;
  }
}
