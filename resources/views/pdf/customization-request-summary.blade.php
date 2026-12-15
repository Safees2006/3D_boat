<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Customization Request Summary - {{ $requestRecord->reference_number }}</title>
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
            width: 33.33%;
        }
        .meta-label {
            font-size: 9px;
            text-transform: uppercase;
            color: #64748b;
            display: block;
        }
        .meta-value {
            font-size: 12px;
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
        .disclaimer {
            margin-top: 18px;
            padding: 10px 12px;
            background-color: #fffbeb;
            border: 1px solid #fcd34d;
            color: #78350f;
            font-size: 10px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>BoatCraft — Customization Request Summary</h1>
        <p>Traditional Sri Lankan FRP Fishing Boat Customization Platform</p>
    </div>

    <table class="meta-bar">
        <tr>
            <td>
                <span class="meta-label">Reference Number</span>
                <span class="meta-value">{{ $requestRecord->reference_number }}</span>
            </td>
            <td>
                <span class="meta-label">Current Status</span>
                <span class="meta-value">{{ $requestRecord->status->label() }}</span>
            </td>
            <td>
                <span class="meta-label">Submitted Date</span>
                <span class="meta-value">{{ $requestRecord->submitted_at->format('Y-m-d H:i') }} UTC</span>
            </td>
        </tr>
    </table>

    <div class="section-title">Customer Information</div>
    <table class="data">
        <tr>
            <th>Full Name</th>
            <td>{{ $requestRecord->customer_snapshot['full_name'] ?? '-' }}</td>
        </tr>
        <tr>
            <th>Phone Number</th>
            <td>{{ $requestRecord->customer_snapshot['phone_number'] ?? '-' }}</td>
        </tr>
        @if (!empty($requestRecord->customer_snapshot['email']))
            <tr>
                <th>Email Address</th>
                <td>{{ $requestRecord->customer_snapshot['email'] }}</td>
            </tr>
        @endif
        @if (!empty($requestRecord->customer_snapshot['address']))
            <tr>
                <th>Address</th>
                <td>{{ $requestRecord->customer_snapshot['address'] }}</td>
            </tr>
        @endif
        @if (!empty($requestRecord->additional_requirements))
            <tr>
                <th>Additional Requirements</th>
                <td>{{ $requestRecord->additional_requirements }}</td>
            </tr>
        @endif
    </table>

    <div class="section-title">Boat Model Details</div>
    <table class="data">
        <tr>
            <th>Boat Model</th>
            <td>{{ $requestRecord->boat_snapshot['name'] ?? '-' }}</td>
        </tr>
        <tr>
            <th>Model Number</th>
            <td>{{ $requestRecord->boat_snapshot['model_number'] ?? '-' }}</td>
        </tr>
        @if (!empty($requestRecord->boat_snapshot['category']))
            <tr>
                <th>Category</th>
                <td>{{ $requestRecord->boat_snapshot['category'] }}</td>
            </tr>
        @endif
        <tr>
            <th>3D Asset Version</th>
            <td>{{ $requestRecord->model_version }} (Schema v{{ $requestRecord->schema_version }})</td>
        </tr>
    </table>

    <div class="section-title">Selected Customization Options</div>
    @php
        $config = $requestRecord->configuration ?? [];
        $colors = $config['colors'] ?? [];
        $pattern = $config['designPattern'] ?? [];
        $boatName = $config['boatName'] ?? [];
        $stickers = $config['stickers'] ?? [];
        $customLogo = $config['customLogo'] ?? null;
    @endphp
    <table class="data">
        <tr>
            <th>Design Pattern</th>
            <td>{{ ucwords(str_replace('_', ' ', (string) ($pattern['patternId'] ?? 'plain'))) }}</td>
        </tr>
        <tr>
            <th>Part Colours</th>
            <td>
                @foreach ($colors as $part => $hex)
                    <div style="margin-bottom: 3px;">
                        <span class="swatch" style="background-color: {{ $hex }};"></span>
                        <strong>{{ str_replace('_', ' ', $part) }}:</strong> {{ $hex }}
                    </div>
                @endforeach
            </td>
        </tr>
        <tr>
            <th>Boat Name</th>
            <td>
                @if (!empty(trim((string) ($boatName['text'] ?? ''))))
                    <strong>{{ $boatName['text'] }}</strong>
                    (Font: {{ $boatName['fontFamily'] ?? 'sans' }}, Size: {{ $boatName['fontSize'] ?? 42 }}px, Side: {{ $boatName['side'] ?? 'both' }})
                @else
                    None specified
                @endif
            </td>
        </tr>
        <tr>
            <th>Stickers</th>
            <td>
                @if (count($stickers) > 0)
                    @foreach ($stickers as $sticker)
                        <div>{{ $sticker['stickerId'] }} — Side: {{ $sticker['side'] }}, Size: {{ $sticker['size'] }}%, Colour: {{ $sticker['color'] }}</div>
                    @endforeach
                @else
                    No stickers added
                @endif
            </td>
        </tr>
        <tr>
            <th>Custom Logo</th>
            <td>
                @if (!empty($customLogo))
                    {{ $customLogo['fileName'] ?? 'Uploaded Logo' }} ({{ $customLogo['width'] ?? '-' }}x{{ $customLogo['height'] ?? '-' }}px, Side: {{ $customLogo['side'] ?? 'both' }})
                    @if (!empty($embeddedLogoDataUri))
                        <div style="margin-top: 6px;">
                            <img src="{{ $embeddedLogoDataUri }}" alt="Custom Logo" style="max-height: 70px; max-width: 140px;" />
                        </div>
                    @endif
                @else
                    No custom logo uploaded
                @endif
            </td>
        </tr>
    </table>

    @if (count($embeddedPreviews) > 0)
        <div class="section-title">3D Customized Preview Images</div>
        <table class="previews-table">
            @foreach (array_chunk($embeddedPreviews, 2) as $pair)
                <tr>
                    @foreach ($pair as $preview)
                        <td>
                            <img src="{{ $preview['dataUri'] }}" alt="{{ $preview['angle'] }} view" />
                            <span class="angle-label">{{ $preview['angle'] }} view</span>
                        </td>
                    @endforeach
                    @if (count($pair) === 1)
                        <td></td>
                    @endif
                </tr>
            @endforeach
        </table>
    @endif

    <div class="disclaimer">
        <strong>Notice:</strong> This document is a boat customization request summary generated for reference purposes. It is not an official quotation, tax invoice, or confirmed manufacturing order.
    </div>
</body>
</html>
