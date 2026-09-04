import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
  it("renders an accessible title and description", () => {
    render(<EmptyState title="暂无内容" description="稍后再来看看。" />);
    expect(screen.getByRole("heading", { name: "暂无内容" })).toBeInTheDocument();
    expect(screen.getByText("稍后再来看看。")).toBeInTheDocument();
  });
});
