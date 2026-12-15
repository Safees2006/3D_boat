import { Anchor } from 'lucide-react';

export default function AppLogo() {
    return (
        <>
            <div className="flex aspect-square size-8 items-center justify-center rounded-md bg-[#092D40] text-white">
                <Anchor className="size-4.5 text-[#0891B2]" />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-none font-semibold">BoatCraft</span>
            </div>
        </>
    );
}
