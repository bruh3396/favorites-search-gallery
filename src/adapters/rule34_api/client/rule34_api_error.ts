import { RequestError } from "@/core/utils/error/request_error";

export class Rule34ApiError extends RequestError<"network" | "http" | "rejected" | "malformed"> {
  public override name = "Rule34ApiError";
}
