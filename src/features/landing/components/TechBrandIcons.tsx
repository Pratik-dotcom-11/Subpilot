import { useId } from 'react'

export interface BrandIconProps {
  className?: string
}

export function GoogleAntigravityIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  const uid = useId()
  const maskId = `${uid}-ag-mask`
  const f1 = `${uid}-ag-f1`
  const f2 = `${uid}-ag-f2`
  const f3 = `${uid}-ag-f3`
  const f4 = `${uid}-ag-f4`
  const f5 = `${uid}-ag-f5`
  const f6 = `${uid}-ag-f6`
  const f7 = `${uid}-ag-f7`
  const f8 = `${uid}-ag-f8`
  const f9 = `${uid}-ag-f9`
  const f10 = `${uid}-ag-f10`
  const f11 = `${uid}-ag-f11`

  return (
    <svg
      viewBox="0 0 600 600"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Google Antigravity logo"
      className={className}
    >
      <mask id={maskId} width="618" height="580" x="0" y="23" maskUnits="userSpaceOnUse">
        <path
          fill="#fff"
          d="M543.8 563.8c33.5 25.1 83.7 8.4 37.7-37.7-138.2-134-108.9-502.5-280.6-502.5S158.5 392.1 20.4 526.1C-30 576.4 24.6 589 58 563.8c129.8-88 121.4-242.9 242.8-242.9s113 155 242.9 242.9"
        />
      </mask>
      <g mask={`url(#${maskId})`}>
        <g filter={`url(#${f1})`}>
          <path
            fill="#FFE432"
            d="M-25.5-101.2C-35.6-11.4 41.7 71.1 147.3 83.1S346.8 32 357-57.7 289.8-230 184.2-242-15.3-191-25.5-101.2"
          />
        </g>
        <g filter={`url(#${f2})`}>
          <path
            fill="#FC413D"
            d="M381.7 192.3c26.5 114 142.3 184.4 258.7 157.3 116.5-27 189.4-141.3 163-255.2C776.8-19.6 661-90 544.5-63S355.3 78.4 381.7 192.3"
          />
        </g>
        <g filter={`url(#${f3})`}>
          <path
            fill="#00B95C"
            d="M-311 268.7c33.4 117.6 184 177.8 336.3 134.5s248.6-173.7 215.2-291.3S56.5-66-95.8-22.6s-248.7 173.8-215.3 291.3"
          />
        </g>
        <g filter={`url(#${f4})`}>
          <path
            fill="#00B95C"
            d="M-311 268.7c33.4 117.6 184 177.8 336.3 134.5s248.6-173.7 215.2-291.3S56.5-66-95.8-22.6s-248.7 173.8-215.3 291.3"
          />
        </g>
        <g filter={`url(#${f5})`}>
          <path
            fill="#00B95C"
            d="M-190.2 366.2c83.8 85.6 228.2 80.2 322.4-12.1 94.3-92.3 102.7-236.5 18.9-322C67.3-53.7-77.1-48.3-171.3 44c-94.3 92.3-102.7 236.5-18.9 322"
          />
        </g>
        <g filter={`url(#${f6})`}>
          <path
            fill="#3186FF"
            d="M248.3 689c26 112.1 134.6 182.6 242.5 157.6 108-25.1 174.3-136.3 148.3-248.3S504.5 415.7 396.6 440.8 222.3 577 248.3 689"
          />
        </g>
        <g filter={`url(#${f7})`}>
          <path
            fill="#FBBC04"
            d="M64.3-206C9.8-84.6 69.4 60.4 197.5 117.9S473.5 123.5 528 2s-5-266.3-133.2-323.7-276-5.7-330.5 115.7"
          />
        </g>
        <g filter={`url(#${f8})`}>
          <path
            fill="#3186FF"
            d="M-81.7 965.8C-213.6 914 12 487.8 68 345s208.4-216.6 340.3-164.8 288.4 337 232.3 479.9S50.3 1017.6-81.7 965.8"
          />
        </g>
        <g filter={`url(#${f9})`}>
          <path
            fill="#749BFF"
            d="M717.7 435.4c-35.3 41.2-127.5 20.2-205.8-47-78.4-67.1-113.3-155-78-196.2s127.5-20.2 205.9 47c78.4 67.1 113.3 155 78 196.2"
          />
        </g>
        <g filter={`url(#${f10})`}>
          <path
            fill="#FC413D"
            d="M454 225.5c145.3 98.3 312.6 104.8 373.7 14.5S820.6-3.2 675.3-101.5s-312.6-104.7-373.7-14.4 7.2 243.2 152.5 341.4"
          />
        </g>
        <g filter={`url(#${f11})`}>
          <path
            fill="#FFEE48"
            d="M-22.9 65.7c-36 86.8-24.2 174.2 26.3 195.1S124 228.3 160 141.5s24.2-174.2-26.3-195.1S13.1-21.1-22.9 65.7"
          />
        </g>
      </g>
      <defs>
        <filter id={f1} width="495.9" height="439.7" x="-82.2" y="-299.3" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="27.9" />
        </filter>
        <filter id={f2} width="972.5" height="964.1" x="106.3" y="-338.7" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="135" />
        </filter>
        <filter id={f3} width="1023.9" height="912.9" x="-547.2" y="-266.1" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="114.8" />
        </filter>
        <filter id={f4} width="1023.9" height="912.9" x="-547.2" y="-266.1" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="114.8" />
        </filter>
        <filter id={f5} width="915.8" height="914.9" x="-477.5" y="-258.3" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="114.8" />
        </filter>
        <filter id={f6} width="838.3" height="852.2" x="24.5" y="217.6" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="109.1" />
        </filter>
        <filter id={f7} width="899.5" height="881.9" x="-153.6" y="-542.9" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="98.8" />
        </filter>
        <filter id={f8} width="1127.8" height="1163.1" x="-299" y="-12.9" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="88.3" />
        </filter>
        <filter id={f9} width="627.4" height="601.4" x="262.1" y="13.1" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="79" />
        </filter>
        <filter id={f10} width="837.7" height="750.2" x="145.8" y="-313.1" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="66.7" />
        </filter>
        <filter id={f11} width="554.8" height="653.8" x="-208.9" y="-223.3" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="82.6" />
        </filter>
      </defs>
    </svg>
  )
}

export function GitHubIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="GitHub logo"
      className={className}
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  )
}

export function VSCodeIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  const uid = useId()
  const maskId = `${uid}-vsc-mask`
  const gradId = `${uid}-vsc-grad`

  return (
    <svg
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Visual Studio Code logo"
      className={className}
    >
      <mask id={maskId} width="128" height="128" x="0" y="0" maskUnits="userSpaceOnUse">
        <path
          fill="#fff"
          fillRule="evenodd"
          d="M90.767 127.126a7.968 7.968 0 0 0 6.35-.244l26.353-12.681a8 8 0 0 0 4.53-7.209V21.009a8 8 0 0 0-4.53-7.21L97.117 1.12a7.97 7.97 0 0 0-9.093 1.548l-50.45 46.026L15.6 32.013a5.328 5.328 0 0 0-6.807.302l-7.048 6.411a5.335 5.335 0 0 0-.006 7.888L20.796 64 1.74 81.387a5.336 5.336 0 0 0 .006 7.887l7.048 6.411a5.327 5.327 0 0 0 6.807.303l21.974-16.68 50.45 46.025a7.96 7.96 0 0 0 2.743 1.793Zm5.252-92.183L57.74 64l38.28 29.058V34.943Z"
          clipRule="evenodd"
        />
      </mask>
      <g mask={`url(#${maskId})`}>
        <path
          fill="#0065A9"
          d="M123.471 13.82 97.097 1.12A7.973 7.973 0 0 0 88 2.668L1.662 81.387a5.333 5.333 0 0 0 .006 7.887l7.052 6.411a5.333 5.333 0 0 0 6.811.303l103.971-78.875c3.488-2.646 8.498-.158 8.498 4.22v-.306a8.001 8.001 0 0 0-4.529-7.208Z"
        />
        <path
          fill="#007ACC"
          d="m123.471 114.181-26.374 12.698A7.973 7.973 0 0 1 88 125.333L1.662 46.613a5.333 5.333 0 0 1 .006-7.887l7.052-6.411a5.333 5.333 0 0 1 6.811-.303l103.971 78.874c3.488 2.647 8.498.159 8.498-4.219v.306a8.001 8.001 0 0 1-4.529 7.208Z"
        />
        <path
          fill="#1F9CF0"
          d="M97.098 126.882A7.977 7.977 0 0 1 88 125.333c2.952 2.952 8 .861 8-3.314V5.98c0-4.175-5.048-6.266-8-3.313a7.977 7.977 0 0 1 9.098-1.549L123.467 13.8A8 8 0 0 1 128 21.01v85.982a8 8 0 0 1-4.533 7.21l-26.369 12.681Z"
        />
        <path
          fill={`url(#${gradId})`}
          fillRule="evenodd"
          d="M90.69 127.126a7.968 7.968 0 0 0 6.349-.244l26.353-12.681a8 8 0 0 0 4.53-7.21V21.009a8 8 0 0 0-4.53-7.21L97.039 1.12a7.97 7.97 0 0 0-9.093 1.548l-50.45 46.026-21.974-16.68a5.328 5.328 0 0 0-6.807.302l-7.048 6.411a5.336 5.336 0 0 0-.006 7.888L20.718 64 1.662 81.386a5.335 5.335 0 0 0 .006 7.888l7.048 6.411a5.328 5.328 0 0 0 6.807.303l21.975-16.681 50.45 46.026a7.959 7.959 0 0 0 2.742 1.793Zm5.252-92.184L57.662 64l38.28 29.057V34.943Z"
          clipRule="evenodd"
          opacity="0.25"
        />
      </g>
      <defs>
        <linearGradient id={gradId} x1="63.922" x2="63.922" y1="0.33" y2="127.67" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function SupabaseIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  const uid = useId()
  const gradA = `${uid}-sb-a`
  const gradB = `${uid}-sb-b`

  return (
    <svg
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Supabase logo"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradA}
          x1="53.974"
          x2="94.163"
          y1="54.974"
          y2="71.829"
          gradientTransform="translate(29.387 60.096) scale(1.1436)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#249361" />
          <stop offset="1" stopColor="#3ecf8e" />
        </linearGradient>
        <linearGradient
          id={gradB}
          x1="36.156"
          x2="54.484"
          y1="30.578"
          y2="65.081"
          gradientTransform="translate(29.387 60.096) scale(1.1436)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" />
          <stop offset="1" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradA})`}
        d="M102.24 186.21c-3.267 4.117-9.904 1.862-9.977-3.397l-1.156-76.906h51.715c9.365 0 14.587 10.817 8.763 18.149z"
        transform="translate(-27.722 -60.338)"
      />
      <path
        fill={`url(#${gradB})`}
        fillOpacity=".2"
        d="M102.24 186.21c-3.267 4.117-9.904 1.862-9.977-3.397l-1.156-76.906h51.715c9.365 0 14.587 10.817 8.763 18.149z"
        transform="translate(-27.722 -60.338)"
      />
      <path
        fill="#3ecf8e"
        d="M53.484 2.128c3.267-4.117 9.905-1.862 9.977 3.396l.508 76.907H12.902c-9.365 0-14.587-10.817-8.764-18.149z"
      />
    </svg>
  )
}

export function VercelIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Vercel logo"
      className={className}
    >
      <path d="m12 1.608 12 20.784H0Z" />
    </svg>
  )
}

export function ReactIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="React logo"
      className={className}
    >
      <g fill="#087EA4">
        <circle cx="64" cy="64" r="11.4" />
        <path d="M107.3 45.2c-2.2-.8-4.5-1.6-6.9-2.3.6-2.4 1.1-4.8 1.5-7.1 2.1-13.2-.2-22.5-6.6-26.1-1.9-1.1-4-1.6-6.4-1.6-7 0-15.9 5.2-24.9 13.9-9-8.7-17.9-13.9-24.9-13.9-2.4 0-4.5.5-6.4 1.6-6.4 3.7-8.7 13-6.6 26.1.4 2.3.9 4.7 1.5 7.1-2.4.7-4.7 1.4-6.9 2.3C8.2 50 1.4 56.6 1.4 64s6.9 14 19.3 18.8c2.2.8 4.5 1.6 6.9 2.3-.6 2.4-1.1 4.8-1.5 7.1-2.1 13.2.2 22.5 6.6 26.1 1.9 1.1 4 1.6 6.4 1.6 7.1 0 16-5.2 24.9-13.9 9 8.7 17.9 13.9 24.9 13.9 2.4 0 4.5-.5 6.4-1.6 6.4-3.7 8.7-13 6.6-26.1-.4-2.3-.9-4.7-1.5-7.1 2.4-.7 4.7-1.4 6.9-2.3 12.5-4.8 19.3-11.4 19.3-18.8s-6.8-14-19.3-18.8zM92.5 14.7c4.1 2.4 5.5 9.8 3.8 20.3-.3 2.1-.8 4.3-1.4 6.6-5.2-1.2-10.7-2-16.5-2.5-3.4-4.8-6.9-9.1-10.4-13 7.4-7.3 14.9-12.3 21-12.3 1.3 0 2.5.3 3.5.9zM81.3 74c-1.8 3.2-3.9 6.4-6.1 9.6-3.7.3-7.4.4-11.2.4-3.9 0-7.6-.1-11.2-.4-2.2-3.2-4.2-6.4-6-9.6-1.9-3.3-3.7-6.7-5.3-10 1.6-3.3 3.4-6.7 5.3-10 1.8-3.2 3.9-6.4 6.1-9.6 3.7-.3 7.4-.4 11.2-.4 3.9 0 7.6.1 11.2.4 2.2 3.2 4.2 6.4 6 9.6 1.9 3.3 3.7 6.7 5.3 10-1.7 3.3-3.4 6.6-5.3 10zm8.3-3.3c1.5 3.5 2.7 6.9 3.8 10.3-3.4.8-7 1.4-10.8 1.9 1.2-1.9 2.5-3.9 3.6-6 1.2-2.1 2.3-4.2 3.4-6.2zM64 97.8c-2.4-2.6-4.7-5.4-6.9-8.3 2.3.1 4.6.2 6.9.2 2.3 0 4.6-.1 6.9-.2-2.2 2.9-4.5 5.7-6.9 8.3zm-18.6-15c-3.8-.5-7.4-1.1-10.8-1.9 1.1-3.3 2.3-6.8 3.8-10.3 1.1 2 2.2 4.1 3.4 6.1 1.2 2.2 2.4 4.1 3.6 6.1zm-7-25.5c-1.5-3.5-2.7-6.9-3.8-10.3 3.4-.8 7-1.4 10.8-1.9-1.2 1.9-2.5 3.9-3.6 6-1.2 2.1-2.3 4.2-3.4 6.2zM64 30.2c2.4 2.6 4.7 5.4 6.9 8.3-2.3-.1-4.6-.2-6.9-.2-2.3 0-4.6.1-6.9.2 2.2-2.9 4.5-5.7 6.9-8.3zm22.2 21l-3.6-6c3.8.5 7.4 1.1 10.8 1.9-1.1 3.3-2.3 6.8-3.8 10.3-1.1-2.1-2.2-4.2-3.4-6.2zM31.7 35c-1.7-10.5-.3-17.9 3.8-20.3 1-.6 2.2-.9 3.5-.9 6 0 13.5 4.9 21 12.3-3.5 3.8-7 8.2-10.4 13-5.8.5-11.3 1.4-16.5 2.5-.6-2.3-1-4.5-1.4-6.6zM7 64c0-4.7 5.7-9.7 15.7-13.4 2-.8 4.2-1.5 6.4-2.1 1.6 5 3.6 10.3 6 15.6-2.4 5.3-4.5 10.5-6 15.5C15.3 75.6 7 69.6 7 64zm28.5 49.3c-4.1-2.4-5.5-9.8-3.8-20.3.3-2.1.8-4.3 1.4-6.6 5.2 1.2 10.7 2 16.5 2.5 3.4 4.8 6.9 9.1 10.4 13-7.4 7.3-14.9 12.3-21 12.3-1.3 0-2.5-.3-3.5-.9zM96.3 93c1.7 10.5.3 17.9-3.8 20.3-1 .6-2.2.9-3.5.9-6 0-13.5-4.9-21-12.3 3.5-3.8 7-8.2 10.4-13 5.8-.5 11.3-1.4 16.5-2.5.6 2.3 1 4.5 1.4 6.6zm9-15.6c-2 .8-4.2 1.5-6.4 2.1-1.6-5-3.6-10.3-6-15.6 2.4-5.3 4.5-10.5 6-15.5 13.8 4 22.1 10 22.1 15.6 0 4.7-5.8 9.7-15.7 13.4z" />
      </g>
    </svg>
  )
}

export function TypeScriptIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="TypeScript logo"
      className={className}
    >
      <path fill="#fff" d="M22.67 47h99.67v73.67H22.67z" />
      <path
        fill="#3178C6"
        d="M1.5 63.91v62.5h125v-125H1.5zm100.73-5a15.56 15.56 0 017.82 4.5 20.58 20.58 0 013 4c0 .16-5.4 3.81-8.69 5.85-.12.08-.6-.44-1.13-1.23a7.09 7.09 0 00-5.87-3.53c-3.79-.26-6.23 1.73-6.21 5a4.58 4.58 0 00.54 2.34c.83 1.73 2.38 2.76 7.24 4.86 8.95 3.85 12.78 6.39 15.16 10 2.66 4 3.25 10.46 1.45 15.24-2 5.2-6.9 8.73-13.83 9.9a38.32 38.32 0 01-9.52-.1 23 23 0 01-12.72-6.63c-1.15-1.27-3.39-4.58-3.25-4.82a9.34 9.34 0 011.15-.73L82 101l3.59-2.08.75 1.11a16.78 16.78 0 004.74 4.54c4 2.1 9.46 1.81 12.16-.62a5.43 5.43 0 00.69-6.92c-1-1.39-3-2.56-8.59-5-6.45-2.78-9.23-4.5-11.77-7.24a16.48 16.48 0 01-3.43-6.25 25 25 0 01-.22-8c1.33-6.23 6-10.58 12.82-11.87a31.66 31.66 0 019.49.26zm-29.34 5.24v5.12H56.66v46.23H45.15V69.26H28.88v-5a49.19 49.19 0 01.12-5.17C29.08 59 39 59 51 59h21.83z"
      />
    </svg>
  )
}

export function TailwindCssIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Tailwind CSS logo"
      className={className}
    >
      <path
        fill="#06B6D4"
        d="M64.004 25.602c-17.067 0-27.73 8.53-32 25.597 6.398-8.531 13.867-11.73 22.398-9.597 4.871 1.214 8.352 4.746 12.207 8.66C72.883 56.629 80.145 64 96.004 64c17.066 0 27.73-8.531 32-25.602-6.399 8.536-13.867 11.735-22.399 9.602-4.87-1.215-8.347-4.746-12.207-8.66-6.27-6.367-13.53-13.738-29.394-13.738zM32.004 64c-17.066 0-27.73 8.531-32 25.602C6.402 81.066 13.87 77.867 22.402 80c4.871 1.215 8.352 4.746 12.207 8.66 6.274 6.367 13.536 13.738 29.395 13.738 17.066 0 27.73-8.53 32-25.597-6.399 8.531-13.867 11.73-22.399 9.597-4.87-1.214-8.347-4.746-12.207-8.66C55.128 71.371 47.868 64 32.004 64zm0 0"
      />
    </svg>
  )
}

export function ViteIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  const uid = useId()
  const gradA = `${uid}-vite-a`
  const gradB = `${uid}-vite-b`

  return (
    <svg
      viewBox="0 0 128 128"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Vite logo"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradA}
          x1="6"
          x2="235"
          y1="33"
          y2="344"
          gradientTransform="translate(0 .937) scale(.3122)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#41d1ff" />
          <stop offset="1" stopColor="#bd34fe" />
        </linearGradient>
        <linearGradient
          id={gradB}
          x1="194.651"
          x2="236.076"
          y1="8.818"
          y2="292.989"
          gradientTransform="translate(0 .937) scale(.3122)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#ffea83" />
          <stop offset=".083" stopColor="#ffdd35" />
          <stop offset="1" stopColor="#ffa800" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradA})`}
        d="M124.766 19.52 67.324 122.238c-1.187 2.121-4.234 2.133-5.437.024L3.305 19.532c-1.313-2.302.652-5.087 3.261-4.622L64.07 25.187a3.09 3.09 0 0 0 1.11 0l56.3-10.261c2.598-.473 4.575 2.289 3.286 4.594Zm0 0"
      />
      <path
        fill={`url(#${gradB})`}
        d="M91.46 1.43 48.954 9.758a1.56 1.56 0 0 0-1.258 1.437l-2.617 44.168a1.563 1.563 0 0 0 1.91 1.614l11.836-2.735a1.562 1.562 0 0 1 1.88 1.836l-3.517 17.219a1.562 1.562 0 0 0 1.985 1.805l7.308-2.223c1.133-.344 2.223.652 1.985 1.812l-5.59 27.047c-.348 1.692 1.902 2.614 2.84 1.164l.625-.968 34.64-69.13c.582-1.16-.421-2.48-1.69-2.234l-12.185 2.352a1.558 1.558 0 0 1-1.793-1.965l7.95-27.562A1.56 1.56 0 0 0 91.46 1.43Zm0 0"
      />
    </svg>
  )
}

export function MotionIcon({ className = 'h-5 w-5' }: BrandIconProps) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md bg-[#FFF312] p-0.5 shadow-[inset_0_0_0_1px_rgba(24,25,27,0.12)] ${className}`}
    >
      <svg
        viewBox="0 0 25.364 9"
        fill="#18191B"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Motion logo"
        className="w-full"
      >
        <path d="M 9.587 0 L 4.57 9 L 0 9 L 3.917 1.972 C 4.524 0.883 6.039 0 7.301 0 Z M 20.794 2.25 C 20.794 1.007 21.817 0 23.079 0 C 24.341 0 25.364 1.007 25.364 2.25 C 25.364 3.493 24.341 4.5 23.079 4.5 C 21.817 4.5 20.794 3.493 20.794 2.25 Z M 10.443 0 L 15.013 0 L 9.997 9 L 5.427 9 Z M 15.841 0 L 20.411 0 L 16.494 7.028 C 15.887 8.117 14.372 9 13.11 9 L 10.825 9 Z" />
      </svg>
    </span>
  )
}
