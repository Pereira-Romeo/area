import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { env } from "../config/env.js";

//encrypts third party tokens before they go in the database (AES-256-GCM).
//stored format: v1.<iv>.<auth tag>.<ciphertext>, all base64url.
//"context" (ex: "12:github") is authenticated but not stored: a ciphertext copied to another row fails to decrypt.
@Injectable()
export class TokenCipher {
  private readonly key = Buffer.from(env.OAUTH_TOKEN_ENCRYPTION_KEY, "hex");

  encrypt(plain: string, context: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    cipher.setAAD(Buffer.from(context));
    const encrypted = Buffer.concat([
      cipher.update(plain, "utf8"),
      cipher.final()
    ]);
    return ["v1", iv, cipher.getAuthTag(), encrypted]
      .map((part) =>
        typeof part === "string" ? part : part.toString("base64url")
      )
      .join(".");
  }

  decrypt(stored: string, context: string): string {
    const [version, iv, tag, encrypted] = stored.split(".");
    if (version !== "v1" || !iv || !tag || !encrypted)
      throw new Error("Unsupported encrypted token format");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      this.key,
      Buffer.from(iv, "base64url")
    );
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encrypted, "base64url")),
      decipher.final()
    ]).toString("utf8");
  }
}
