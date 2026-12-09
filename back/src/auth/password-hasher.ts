import { randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import argon2 from "argon2";

//argon2id with the library defaults. Kept in its own class so the algorithm can be changed in one place.
@Injectable()
export class PasswordHasher {
  //hash of a random password nobody knows, used to spend the same time when the email doesn't exist
  private readonly dummyHash = argon2.hash(randomBytes(16).toString("hex"));

  hash(plain: string): Promise<string> {
    return argon2.hash(plain);
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }

  async verifyAgainstDummy(plain: string): Promise<void> {
    await this.verify(await this.dummyHash, plain);
  }
}
