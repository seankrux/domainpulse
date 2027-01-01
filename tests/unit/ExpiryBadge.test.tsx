import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExpiryBadge } from "../../components/ExpiryBadge/ExpiryBadge";

describe("ExpiryBadge", () => {
  it.each([undefined, Number.NaN, Number.POSITIVE_INFINITY])(
    "falls back to the expiring label for an unusable count (%s)",
    (daysUntilExpiry) => {
      const html = renderToStaticMarkup(<ExpiryBadge expiry={{ status: "expiring", daysUntilExpiry }} />);
      expect(html).toContain("Expiring</button>");
    },
  );

  it("keeps a valid zero-day countdown", () => {
    const html = renderToStaticMarkup(<ExpiryBadge expiry={{ status: "expiring", daysUntilExpiry: 0 }} />);
    expect(html).toContain("0d</button>");
  });
});
