function CircularProgress({
    percentage = 0,
    size = 116,
    strokeWidth = 10,
    label = "Progress"
}) {
    const clamped = Math.max(0, Math.min(100, Number(percentage) || 0));
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (clamped / 100) * circumference;

    return (
        <div
            className="relative inline-flex shrink-0 items-center justify-center"
            style={{ width: size, height: size }}
        >
            <svg width={size} height={size} className="-rotate-90">
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="transparent"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth={strokeWidth}
                />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="transparent"
                    stroke="#FFFFFF"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-500"
                />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-extrabold leading-none text-white">
                    {clamped}%
                </span>
                {label && (
                    <span className="mt-1 text-[11px] font-medium text-blue-100">
                        {label}
                    </span>
                )}
            </div>
        </div>
    );
}

export default CircularProgress;
