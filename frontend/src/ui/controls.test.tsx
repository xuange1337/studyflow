import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";

import { Button, Input, Modal } from "./controls";

it("activates a button and blocks a repeat while loading or disabled", async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  const { rerender } = render(<Button onClick={onClick}>Сохранить</Button>);
  const button = screen.getByRole("button", { name: "Сохранить" });
  await user.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);

  rerender(<Button onClick={onClick} loading>Сохранить</Button>);
  expect(button).toHaveAttribute("aria-busy", "true");
  await user.click(button);
  rerender(<Button onClick={onClick} disabled>Сохранить</Button>);
  await user.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

it("exposes the field error as part of the field description", () => {
  const onChange = vi.fn();
  render(<Input label="Название" value="Черновик" onChange={onChange} error="Слишком короткое название" />);
  const field = screen.getByRole("textbox", { name: "Название" });
  expect(field).toHaveValue("Черновик");
  expect(field).toHaveAccessibleDescription("Слишком короткое название");
  expect(field).toBeInvalid();
  fireEvent.change(field, { target: { value: "Задача" } });
  expect(onChange).toHaveBeenCalledTimes(1);
});

it("opens a named dialog, places focus inside and handles native dismissal", async () => {
  function Example() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Открыть</Button>
        <Modal open={open} title="Новая задача" onClose={() => setOpen(false)}>
          <Input label="Название" autoFocus />
        </Modal>
      </>
    );
  }

  render(<Example />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Открыть" }));
  const dialog = screen.getByRole("dialog", { name: "Новая задача" });
  expect(dialog).toContainElement(document.activeElement as HTMLElement);
  expect(within(dialog).getByRole("textbox")).toBeVisible();
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
