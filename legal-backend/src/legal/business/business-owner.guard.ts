import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { SignedInRequest } from "../auth/decorators.js";
import { BusinessContext } from "./business-context.js";

// Check 3: is this business yours? Applies to every address that contains
// :businessId. The answer is the same for a business that does not exist, so
// nobody can learn which ids are real. A record that is not in your own business
// is different: the endpoint answers 404.
@Injectable()
export class BusinessOwnerGuard implements CanActivate {
  constructor(private readonly businesses: BusinessContext) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SignedInRequest>();
    const { businessId } = request.params;
    if (businessId === undefined) return true;
    const owned =
      request.legalUser && typeof businessId === "string"
        ? await this.businesses.findOwned(request.legalUser.userId, businessId)
        : null;
    if (!owned) throw new ForbiddenException("This business is not yours.");
    return true;
  }
}
