import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "isPublic";

//the AuthGuard is global: every route requires a valid token unless it is marked with @Public().
//can be put on a single route or on a whole controller.
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
