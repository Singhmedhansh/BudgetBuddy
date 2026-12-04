import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Inline } from "./RichText";

const html = (text: string) => renderToStaticMarkup(<Inline text={text} />);

describe("Inline links", () => {
  it("links an on-site path", () => {
    expect(html("[Contact](/contact)")).toContain('href="/contact"');
  });
  it("links a mailto address", () => {
    expect(html("[a@b.com](mailto:a@b.com)")).toContain('href="mailto:a@b.com"');
  });
  it("never links other external or unsafe targets", () => {
    for (const t of ["[x](https://evil.example)", "[x](javascript:alert(1))", "[x](//evil.example)", "[x](mailto:a@b.com?cc=c@d.com)", "[x](tel:123)"]) {
      expect(html(t)).not.toContain("<a");
    }
  });
});
