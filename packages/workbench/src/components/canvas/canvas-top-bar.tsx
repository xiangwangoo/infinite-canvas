import { UserStatusActions } from "@workbench/components/layout/user-status-actions";
import type { CanvasViewController } from "@workbench/lib/canvas/canvas-view";

export function CanvasTopBar({ view }: { view: CanvasViewController }) {
    const scope = view.scope;
    return <div className="pointer-events-none absolute left-0 right-0 top-0 z-50 flex h-[var(--canvas-header-height)] items-center justify-between px-5">
        <div className="pointer-events-auto flex min-w-0 items-center gap-2">
            <UserStatusActions variant="canvas" region="canvas-leading" canvasScope={scope} projectMenu="exclude" />
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5" data-canvas-no-zoom>
            <UserStatusActions variant="canvas" canvasScope={scope} />
        </div>
    </div>;
}
