import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Favicon } from "../../components/Favicon/Favicon";

describe("Favicon", () => {
  it("starts a new image load when the domain changes after an error", () => {
    const { container, rerender } = render(<Favicon url="alpha.example" />);
    const failedImage = container.querySelector("img");
    if (!failedImage) throw new Error("Expected the initial favicon");
    fireEvent.error(failedImage);
    expect(screen.getByText("A")).toBeInTheDocument();

    rerender(<Favicon url="beta.example" />);
    const nextImage = container.querySelector("img");
    expect(nextImage, "a new domain has an image to load").toHaveAttribute("src", expect.stringContaining("domain=beta.example"));
    expect(screen.queryByText("A")).not.toBeInTheDocument();
    if (!nextImage) throw new Error("Expected the next favicon");
    fireEvent.load(nextImage);
    expect(nextImage).toHaveClass("opacity-100");

    rerender(<Favicon url="gamma.example" />);
    expect(container.querySelector("img")).toHaveClass("opacity-0");
  });
});
