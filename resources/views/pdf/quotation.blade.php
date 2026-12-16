<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Quotation - {{ $quotation->quotation_number }}</title>
    <style>
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 11px;
            color: #1e293b;
            line-height: 1.45;
            margin: 22px;
        }
        .header {
            background-color: #092d40;
            color: #ffffff;
            padding: 16px 20px;
            border-radius: 6px;
            margin-bottom: 16px;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
        }
        .header h1 {
            margin: 0 0 4px 0;
            font-size: 18px;
            color: #ffffff;
        }
        .header p {
            margin: 0;
            font-size: 10.5px;
            color: #bae6fd;
        }
        .badge {
            display: inline-block;
            background-color: #0891b2;
            color: #ffffff;
            padding: 4px 10px;
            border-radius: 4px;
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
        }
        .meta-bar {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .meta-bar td {
            background-color: #f4f7fa;
            border: 1px solid #cbd5e1;
            padding: 7px 10px;
            width: 25%;
        }
        .meta-label {
            font-size: 8.5px;
            text-transform: uppercase;
            color: #64748b;
            display: block;
        }
        .meta-value {
            font-size: 11.5px;
            font-weight: bold;
            color: #092d40;
        }
        .section-title {
            font-size: 11.5px;
            font-weight: bold;
            color: #092d40;
            border-bottom: 2px solid #0891b2;
            padding-bottom: 4px;
            margin: 14px 0 8px 0;
            text-transform: uppercase;
        }
        table.data, table.items, table.totals {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        table.data th, table.data td,
        table.items th, table.items td {
            border: 1px solid #e2e8f0;
            padding: 6px 8px;
            vertical-align: top;
        }
        table.data th {
            background-color: #f8fafc;
            color: #475569;
            width: 26%;
            font-size: 10px;
            text-align: left;
        }
        table.items th {
            background-color: #092d40;
            color: #ffffff;
            font-size: 10px;
            text-align: left;
        }
        .num {
            text-align: right;
            white-space: nowrap;
        }
        table.totals {
            width: 48%;
            margin-left: auto;
            margin-top: 8px;
        }
        table.totals td {
            border: 1px solid #cbd5e1;
            padding: 6px 9px;
        }
        table.totals .grand-row td {
            background-color: #092d40;
            color: #ffffff;
            font-weight: bold;
            font-size: 12px;
        }
        .previews-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
        }
        .previews-table td {
            width: 50%;
            padding: 6px;
            text-align: center;
            border: 1px solid #e2e8f0;
        }
        .previews-table img {
            max-width: 100%;
            max-height: 140px;
        }
        .angle-label {
            display: block;
            font-size: 9px;
            color: #475569;
            margin-top: 3px;
            text-transform: uppercase;
        }
        .box {
            background-color: #f8fafc;
            border: 1px solid #cbd5e1;
            padding: 8px 10px;
            border-radius: 4px;
            font-size: 10px;
            white-space: pre-line;
        }
        .accepted-box {
            background-color: #ecfdf5;
            border: 1px solid #34d399;
            color: #065f46;
            padding: 8px 10px;
            border-radius: 4px;
            font-size: 10px;
            margin-top: 10px;
        }
        .footer-note {
            margin-top: 16px;
            font-size: 9.5px;
            color: #64748b;
            border-top: 1px solid #cbd5e1;
            padding-top: 8px;
        }
    </style>
</head>
<body>
    <div class="header">
        <table class="header-table">
            <tr>
                <td>
                    <h1>BoatCraft — Boat Customization Quotation</h1>
                    <p>Traditional Sri Lankan FRP Fishing Boat Manufacturing Yard</p>
                </td>
                <td style="text-align: right; vertical-align: middle;">
                    <span class="badge">{{ $quotation->status->label() }}</span>
                </td>
            </tr>
        </table>
    </div>

    <table class="meta-bar">
        <tr>
            <td>
                <span class="meta-label">Quotation Number</span>
                <span class="meta-value">{{ $quotation->quotation_number }} (Rev #{{ $quotation->current_revision_number }})</span>
            </td>
            <td>
                <span class="meta-label">Request Reference</span>
                <span class="meta-value">{{ $quotation->customizationRequest?->reference_number ?? '-' }}</span>
            </td>
            <td>
                <span class="meta-label">Quotation Date</span>
                <span class="meta-value">{{ $quotation->quotation_date?->format('Y-m-d') ?? '-' }}</span>
            </td>
            <td>
                <span class="meta-label">Valid Until</span>
                <span class="meta-value">{{ $quotation->valid_until?->format('Y-m-d') ?? '-' }}</span>
            </td>
        </tr>
    </table>

    <div class="section-title">Customer & Vessel Details</div>
    <table class="data">
        <tr>
            <th>Customer Name</th>
            <td>{{ $quotation->customer_snapshot['full_name'] ?? '-' }}</td>
        </tr>
        <tr>
            <th>Phone Number</th>
            <td>{{ $quotation->customer_snapshot['phone_number'] ?? '-' }}</td>
        </tr>
        @if (!empty($quotation->customer_snapshot['email']))
            <tr>
                <th>Email Address</th>
                <td>{{ $quotation->customer_snapshot['email'] }}</td>
            </tr>
        @endif
        @if (!empty($quotation->customer_snapshot['address']))
            <tr>
                <th>Address</th>
                <td>{{ $quotation->customer_snapshot['address'] }}</td>
            </tr>
        @endif
        <tr>
            <th>Boat Model</th>
            <td>{{ $quotation->boat_snapshot['name'] ?? '-' }} ({{ $quotation->boat_snapshot['model_number'] ?? '-' }})</td>
        </tr>
        <tr>
            <th>Boat Name (Hull Text)</th>
            <td>{{ $quotation->configuration['boatName']['text'] ?? 'None' }}</td>
        </tr>
        <tr>
            <th>3D Asset Version</th>
            <td>v{{ $quotation->model_version }} (Schema v{{ $quotation->schema_version }})</td>
        </tr>
        @if ($quotation->estimated_completion_date)
            <tr>
                <th>Estimated Completion Date</th>
                <td>{{ $quotation->estimated_completion_date->format('Y-m-d') }}</td>
            </tr>
        @endif
    </table>

    <div class="section-title">Quotation Breakdown ({{ $quotation->currency }})</div>
    <table class="items">
        <thead>
            <tr>
                <th style="width: 6%;">#</th>
                <th style="width: 48%;">Description</th>
                <th class="num" style="width: 12%;">Qty</th>
                <th class="num" style="width: 17%;">Unit Rate</th>
                <th class="num" style="width: 17%;">Amount</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($quotation->items as $idx => $item)
                <tr>
                    <td>{{ $idx + 1 }}</td>
                    <td>{{ $item->description }}</td>
                    <td class="num">{{ number_format((float) $item->quantity, 2) }}</td>
                    <td class="num">{{ number_format((float) $item->unit_rate, 2) }}</td>
                    <td class="num">{{ number_format((float) $item->amount, 2) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="totals">
        <tr>
            <td>Subtotal</td>
            <td class="num">{{ $quotation->currency }} {{ number_format((float) $quotation->subtotal, 2) }}</td>
        </tr>
        @if ((float) $quotation->discount_amount > 0)
            <tr>
                <td>
                    Discount
                    @if ($quotation->discount_type->value === 'percentage')
                        ({{ number_format((float) $quotation->discount_value, 2) }}%)
                    @endif
                </td>
                <td class="num">- {{ $quotation->currency }} {{ number_format((float) $quotation->discount_amount, 2) }}</td>
            </tr>
        @endif
        @if ($quotation->tax_rate !== null && (float) $quotation->tax_amount > 0)
            <tr>
                <td>Tax ({{ number_format((float) $quotation->tax_rate, 2) }}%)</td>
                <td class="num">{{ $quotation->currency }} {{ number_format((float) $quotation->tax_amount, 2) }}</td>
            </tr>
        @endif
        <tr class="grand-row">
            <td>Grand Total</td>
            <td class="num">{{ $quotation->currency }} {{ number_format((float) $quotation->grand_total, 2) }}</td>
        </tr>
    </table>

    @if (count($embeddedPreviews) > 0)
        <div class="section-title">Customized 3D Boat Preview</div>
        <table class="previews-table">
            @foreach (array_chunk($embeddedPreviews, 2) as $pair)
                <tr>
                    @foreach ($pair as $preview)
                        <td>
                            <img src="{{ $preview['dataUri'] }}" alt="{{ $preview['angle'] }} view" />
                            <span class="angle-label">{{ $preview['angle'] }} View</span>
                        </td>
                    @endforeach
                    @if (count($pair) === 1)
                        <td></td>
                    @endif
                </tr>
            @endforeach
        </table>
    @endif

    @if (!empty($quotation->customer_notes))
        <div class="section-title">Notes</div>
        <div class="box">{{ $quotation->customer_notes }}</div>
    @endif

    @if (!empty($quotation->terms_and_conditions))
        <div class="section-title">Terms &amp; Conditions</div>
        <div class="box">{{ $quotation->terms_and_conditions }}</div>
    @endif

    @if ($latestAcceptance)
        <div class="accepted-box">
            <strong>Customer Acceptance Recorded:</strong> Accepted Revision #{{ $latestAcceptance->revision_number }}
            for {{ $latestAcceptance->currency }} {{ number_format((float) $latestAcceptance->accepted_amount, 2) }}
            on {{ $latestAcceptance->accepted_at?->format('Y-m-d H:i') }} UTC.
        </div>
    @endif

    <div class="footer-note">
        This document is an official BoatCraft boat customization quotation (not a payment invoice or receipt).
    </div>
</body>
</html>
