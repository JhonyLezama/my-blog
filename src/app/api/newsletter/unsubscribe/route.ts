import { handleNewsletterAction } from "../../../../lib/newsletter-route";

export async function GET(request: Request): Promise<Response> {
  return handleNewsletterAction(request, "unsubscribe");
}
