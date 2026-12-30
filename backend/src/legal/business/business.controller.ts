import { Controller, Get, NotFoundException, Param } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { BusinessContext, type BusinessSummary } from "./business-context.js";

@ApiTags("business")
@Roles("OWNER")
@Controller("businesses")
export class BusinessController {
  constructor(private readonly businesses: BusinessContext) {}

  @Get()
  @ApiOperation({ summary: "The signed-in user's own businesses" })
  list(@User() user: CurrentUser): Promise<BusinessSummary[]> {
    return this.businesses.listOwnedBy(user.userId);
  }

  @Get(":businessId")
  @ApiOperation({ summary: "One of your businesses" })
  async get(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
  ): Promise<BusinessSummary> {
    const business = await this.businesses.findOwned(user.userId, businessId);
    // The guard has already refused other people's businesses.
    if (!business) throw new NotFoundException();
    return business;
  }
}
