import { RequestError } from "@/core/utils/error/request_error";

export class Rule34CdnError extends RequestError<"network" | "http"> {
  public override name = "Rule34CdnError";
}
