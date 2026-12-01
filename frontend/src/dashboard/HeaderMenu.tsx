import { Menu } from "@base-ui/react/menu";
import { Ellipsis } from "lucide-react";
import { Link } from "react-router";

import { routes } from "@/app/routes";
import { Button } from "@/components/ui/button";

const itemClass = "flex cursor-default rounded-md px-3 py-2 text-sm outline-none select-none data-highlighted:bg-muted";

export function HeaderMenu({ onLogout }: { onLogout: () => void }) {
  return (
    <Menu.Root>
      <Menu.Trigger render={<Button variant="ghost" size="icon" aria-label="메뉴" />}>
        <Ellipsis aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4}>
          <Menu.Popup className="min-w-36 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md">
            <Menu.LinkItem className={itemClass} render={<Link to={routes.accounts} />}>
              계좌 관리
            </Menu.LinkItem>
            <Menu.LinkItem className={itemClass} render={<Link to={routes.watchlist} />}>
              관심종목
            </Menu.LinkItem>
            <Menu.Item className={itemClass} onClick={onLogout}>
              로그아웃
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
