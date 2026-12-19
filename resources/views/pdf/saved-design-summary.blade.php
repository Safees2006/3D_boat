<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Design Specification - {{ $referenceNumber }}</title>
    <style>
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 11px;
            color: #1e293b;
            line-height: 1.45;
            margin: 24px;
        }
        .header {
            background-color: #092d40;
            color: #ffffff;
            padding: 18px 20px;
            border-radius: 6px;
            margin-bottom: 18px;
        }
        .header h1 {
            margin: 0 0 4px 0;
            font-size: 18px;
        }
        .header p {
            margin: 0;
            font-size: 11px;
            color: #bae6fd;
        }
        .meta-bar {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
        }
        .meta-bar td {
            background-color: #f4f7fa;
            border: 1px solid #cbd5e1;
            padding: 8px 10px;
            width: 25%;
        }
        .meta-label {
            font-size: 9px;
            text-transform: uppercase;
            color: #64748b;
            display: block;
        }
        .meta-value {
            font-size: 11px;
            font-weight: bold;
            color: #092d40;
        }
        .section-title {
            font-size: 12px;
            font-weight: bold;
            color: #092d40;
            border-bottom: 2px solid #0891b2;
            padding-bottom: 4px;
            margin: 16px 0 8px 0;
            text-transform: uppercase;
        }
        table.data {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
        }
        table.data th,
        table.data td {
            border: 1px solid #e2e8f0;
            padding: 6px 8px;
            text-align: left;
            vertical-align: top;
        }
        table.data th {
            background-color: #f8fafc;
            color: #475569;
            width: 28%;
            font-size: 10px;
        }
        .swatch {
            display: inline-block;
            width: 11px;
            height: 11px;
            border: 1px solid #94a3b8;
            vertical-align: middle;
            margin-right: 5px;
        }
        .previews-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 8px;
        }
        .previews-table td {
            width: 50%;
            padding: 6px;
            text-align: center;
            border: 1px solid #e2e8f0;
        }
        .previews-table img {
            max-width: 100%;
            max-height: 155px;
        }
        .angle-label {
            display: block;
            font-size: 9px;
            color: #475569;
            margin-top: 4px;
            text-transform: uppercase;
        }
        .footer-note {
            margin-top: 18px;
            padding: 10px 12px;
            background-color: #f1f5f9;
            border: 1px solid #cbd5e1;
            color: #334155;
            font-size: 10px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>BoatCraft Yard — Boat Design Specification</h1>
        <p>{{ $title }} · Prepared by {{ $preparedBy }}</p>
    </div>

    <table class="meta-bar">
        <tr>
            <td>
                <span class="meta-label">Design Reference</span>
                <span class="meta-value">{{ $referenceNumber }}</span>
            </td>
            <td>
                <span class="meta-label">Status</span>
                <span class="meta-value">{{ $statusLabel }}</span>
            </td>
            <td>
                <span class="meta-label">Boat Model &amp; GLB Version</span>
                <span class="meta-value">{{ $boatNameModel }} (v{{ $modelVersion }})</span>
            </td>
            <td>
                <span class="meta-label">Export Date</span>
                <span class="meta-value">{{ $exportedAt }}</span>
            </td>
        </tr>
    </table>

    <div class="section-title">Customer Information</div>
    <table class="data">
        <tr>
            <th>Full Name</th>
            <td>{{ $customer['fullName'] ?? 'Walk-in / Unassigned' }}</td>
        </tr>
        <tr>
            <th>Phone Number</th>
            <td>{{ $customer['phoneNumber'] ?? '—' }}</td>
        </tr>
        <tr>
            <th>Email / Address</th>
            <td>{{ $customer['email'] ?? '—' }}{{ !empty($customer['address']) ? ' · '.$customer['address'] : '' }}</td>
        </tr>
        @if(!empty($notes))
        <tr>
            <th>Design Notes</th>
            <td>{{ $notes }}</td>
        </tr>
        @endif
    </table>

    <div class="section-title">Boat Colour Configuration</div>
    <table class="data">
        @if(!empty($variantLabel))
        <tr>
            <th>Design Preset / Variant</th>
            <td><strong>{{ $variantLabel }}</strong></td>
        </tr>
        @endif
        @foreach(($configuration['colors'] ?? []) as $partKey => $hex)
        <tr>
            <th>{{ str_replace('_', ' ', (string) $partKey) }}</th>
            <td>
                <span class="swatch" style="background-color: {{ $hex }};"></span>
                <span>{{ strtoupper((string) $hex) }}</span>
            </td>
        </tr>
        @endforeach
    </table>

    <div class="section-title">Design Pattern, Name &amp; Graphics</div>
    <table class="data">
        <tr>
            <th>Pattern Template</th>
            <td>{{ $configuration['designPattern']['patternId'] ?? 'plain' }}</td>
        </tr>
        <tr>
            <th>Pattern Colours</th>
            <td>
                Primary: {{ $configuration['designPattern']['primaryColor'] ?? '—' }} |
                Secondary: {{ $configuration['designPattern']['secondaryColor'] ?? '—' }} |
                Accent: {{ $configuration['designPattern']['accentColor'] ?? '—' }}
            </td>
        </tr>
        <tr>
            <th>Boat Name</th>
            <td>
                @if(!empty($configuration['boatName']['text']))
                    "{{ $configuration['boatName']['text'] }}"
                    (Font: {{ $configuration['boatName']['fontFamily'] ?? 'sans' }},
                    Size: {{ $configuration['boatName']['fontSize'] ?? 42 }},
                    Text: {{ $configuration['boatName']['color'] ?? '#FFFFFF' }},
                    Outline: {{ $configuration['boatName']['outlineColor'] ?? '#0F172A' }},
                    Side: {{ $configuration['boatName']['side'] ?? 'both' }})
                @else
                    None
                @endif
            </td>
        </tr>
        <tr>
            <th>Stickers ({{ count($configuration['stickers'] ?? []) }})</th>
            <td>
                @if(count($configuration['stickers'] ?? []) > 0)
                    @foreach($configuration['stickers'] as $stk)
                        <div>• {{ $stk['stickerId'] }} — Side: {{ $stk['side'] }}, Size: {{ $stk['size'] }}%, Rot: {{ $stk['rotation'] }}°, Colour: {{ $stk['color'] }}</div>
                    @endforeach
                @else
                    None
                @endif
            </td>
        </tr>
        <tr>
            <th>Custom Logo</th>
            <td>
                @if(!empty($configuration['customLogo']))
                    {{ $configuration['customLogo']['fileName'] ?? 'Logo' }}
                    (Side: {{ $configuration['customLogo']['side'] ?? 'both' }},
                    Size: {{ $configuration['customLogo']['size'] ?? 45 }}%,
                    Pos: {{ $configuration['customLogo']['positionX'] ?? 34 }}/{{ $configuration['customLogo']['positionY'] ?? 52 }},
                    Rot: {{ $configuration['customLogo']['rotation'] ?? 0 }}°)
                    @if(!empty($embeddedLogoDataUri))
                        <div style="margin-top: 6px;"><img src="{{ $embeddedLogoDataUri }}" alt="Custom Logo" style="max-height: 48px;" /></div>
                    @endif
                @else
                    None
                @endif
            </td>
        </tr>
    </table>

    @if(count($embeddedPreviews) > 0)
    <div class="section-title">3D Multi-Angle Renderings</div>
    <table class="previews-table">
        @foreach(array_chunk($embeddedPreviews, 2) as $pair)
        <tr>
            @foreach($pair as $preview)
            <td>
                <img src="{{ $preview['dataUri'] }}" alt="{{ $preview['angle'] }}" />
                <span class="angle-label">{{ $preview['angle'] }} view</span>
            </td>
            @endforeach
            @if(count($pair) === 1)
            <td></td>
            @endif
        </tr>
        @endforeach
    </table>
    @endif

    <div class="footer-note">
        Generated by BoatCraft Yard Studio. Original 3D GLB geometry remains unmodified on server; all customizations are recorded non-destructively per design reference.
    </div>
</body>
</html>
