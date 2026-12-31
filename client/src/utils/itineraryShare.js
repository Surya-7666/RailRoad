const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDuration(mins) {
  const total = Number(mins) || 0;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatReadableDate(isoDate) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3) return isoDate || '';
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return `${SHORT_DAYS[dt.getUTCDay()]}, ${String(d).padStart(2, '0')} ${SHORT_MONTHS[(m || 1) - 1]} ${y}`;
}

function getModeEmoji(mode) {
  if (mode === 'FLIGHT') return '✈️';
  if (mode === 'TRAIN') return '🚆';
  if (mode === 'BUS') return '🚌';
  return '🚕';
}

function getModeLabel(mode) {
  if (mode === 'FLIGHT') return 'FLIGHT';
  if (mode === 'TRAIN') return 'TRAIN';
  if (mode === 'BUS') return 'BUS';
  return 'TRANSFER';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Builds a clean, emoji-structured WhatsApp itinerary message
 * for single journeys or multi-modal Flight/Train + Bus itineraries.
 */
export function buildWhatsAppItineraryText({
  title,
  originLabel,
  destinationLabel,
  travelDate,
  totalDurationMinutes,
  totalFareInr,
  legs = [],
  legDates = [],
  returnBundle = null
}) {
  const lines = [
    `*${title || 'RailRoad Multi-Modal Itinerary'}*`,
    `📍 *Route:* ${originLabel} → ${destinationLabel}`,
    `📅 *Date:* ${formatReadableDate(travelDate)}`,
    `⏱️ *Total Duration:* ${formatDuration(totalDurationMinutes)}`,
    totalFareInr > 0
      ? `💰 *Est. Combined Fare:* ₹${Number(totalFareInr).toLocaleString('en-IN')}`
      : null,
    ``,
    returnBundle ? `*— OUTBOUND JOURNEY —*` : `*— STEP-BY-STEP BOARDING PLAN —*`
  ].filter(Boolean);

  legs.forEach((leg, idx) => {
    const dateInfo = legDates[idx] || {};
    const depDateText = dateInfo.departDateIso ? ` (${formatReadableDate(dateInfo.departDateIso)})` : '';

    if (leg.mode === 'TRANSFER') {
      lines.push(
        `🚕 *Transfer Buffer:* ${leg.operatorOrTrainName} (${formatDuration(leg.durationMinutes)})`
      );
      return;
    }

    const emoji = getModeEmoji(leg.mode);
    const idTag = leg.identifier && leg.mode !== 'BUS' ? ` [${leg.identifier}]` : '';
    const fareTag = Number(leg.fareInr) > 0 ? ` · ₹${Number(leg.fareInr).toLocaleString('en-IN')}` : '';

    lines.push(
      `${emoji} *${leg.operatorOrTrainName}${idTag}*`,
      `   ${leg.fromName} (${leg.fromCode}) → ${leg.toName} (${leg.toCode})`,
      `   Departs: *${leg.departureTime}*${depDateText} | Arrives: *${leg.arrivalTime}* (${formatDuration(leg.durationMinutes)})${fareTag}`
    );
  });

  if (returnBundle) {
    lines.push(
      ``,
      `*— RETURN JOURNEY (${formatReadableDate(returnBundle.travelDate)}) —*`,
      `📍 *Return Route:* ${returnBundle.originLabel} → ${returnBundle.destinationLabel}`,
      `⏱️ *Return Duration:* ${formatDuration(returnBundle.totalDurationMinutes)}`
    );

    (returnBundle.legs || []).forEach((leg) => {
      if (leg.mode === 'TRANSFER') {
        lines.push(`🚕 *Transfer Buffer:* ${leg.operatorOrTrainName} (${formatDuration(leg.durationMinutes)})`);
        return;
      }
      const emoji = getModeEmoji(leg.mode);
      const idTag = leg.identifier && leg.mode !== 'BUS' ? ` [${leg.identifier}]` : '';
      lines.push(
        `${emoji} *${leg.operatorOrTrainName}${idTag}*`,
        `   ${leg.fromName} (${leg.fromCode}) → ${leg.toName} (${leg.toCode})`,
        `   Departs: *${leg.departureTime}* | Arrives: *${leg.arrivalTime}* (${formatDuration(leg.durationMinutes)})`
      );
    });

    if (Number(returnBundle.combinedRoundTripFare) > 0) {
      lines.push(
        ``,
        `💳 *Combined Round-Trip Total:* ₹${Number(returnBundle.combinedRoundTripFare).toLocaleString('en-IN')}`
      );
    }
  }

  lines.push(``, `_Planned via RailRoad Pan-India Travel Rescue_`);
  return lines.join('\n');
}

export async function copyWhatsAppItinerary(payload) {
  const text = buildWhatsAppItineraryText(payload);
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
  }
  return text;
}

export function openWhatsAppShare(payload) {
  const text = buildWhatsAppItineraryText(payload);
  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return text;
}

/**
 * Opens a clean, print-ready A4 Boarding Plan card that saves directly as PDF
 * via browser Print -> Save as PDF with zero external library bloat.
 */
export function exportBoardingPlanPdf({
  badge = 'RailRoad Multi-Modal Boarding Plan',
  originLabel,
  destinationLabel,
  travelDate,
  totalDurationMinutes,
  totalFareInr,
  legs = [],
  legDates = [],
  returnBundle = null
}) {
  const renderLegsHtml = (sectionLegs, sectionLegDates = [], fallbackDate = travelDate) =>
    sectionLegs
      .map((leg, idx) => {
        const dInfo = sectionLegDates[idx] || {};
        const depDateStr = formatReadableDate(dInfo.departDateIso || fallbackDate);
        const arrDateStr = formatReadableDate(dInfo.arriveDateIso || dInfo.departDateIso || fallbackDate);

        if (leg.mode === 'TRANSFER') {
          return `
            <div class="transfer-row">
              <strong>TRANSFER BUFFER:</strong> ${escapeHtml(leg.operatorOrTrainName)}
              <span class="transfer-pill">${escapeHtml(formatDuration(leg.durationMinutes))} (${escapeHtml(leg.availabilityStatus || 'Safe Cushion')})</span>
            </div>
          `;
        }

        const badgeClass =
          leg.mode === 'FLIGHT'
            ? 'badge-black'
            : leg.mode === 'TRAIN'
              ? 'badge-charcoal'
              : 'badge-orange';

        return `
          <div class="leg-card">
            <div class="leg-top">
              <div>
                <span class="mode-badge ${badgeClass}">${escapeHtml(getModeLabel(leg.mode))}${
                  leg.identifier && leg.mode !== 'BUS' ? ` · ${escapeHtml(leg.identifier)}` : ''
                }</span>
                <span class="operator">${escapeHtml(leg.operatorOrTrainName)}</span>
              </div>
              <div class="leg-fare">${
                Number(leg.fareInr) > 0 ? `₹${Number(leg.fareInr).toLocaleString('en-IN')}` : 'Live Fare'
              }</div>
            </div>
            <div class="leg-route">
              ${escapeHtml(leg.fromName)} (${escapeHtml(leg.fromCode)}) &rarr; ${escapeHtml(leg.toName)} (${escapeHtml(leg.toCode)})
            </div>
            <div class="leg-times">
              <div>
                <div class="time-big">${escapeHtml(leg.departureTime)}</div>
                <div class="time-sub">Depart · ${escapeHtml(depDateStr)}</div>
              </div>
              <div class="dur-pill">${escapeHtml(formatDuration(leg.durationMinutes))}</div>
              <div style="text-align:right;">
                <div class="time-big">${escapeHtml(leg.arrivalTime)}</div>
                <div class="time-sub">Arrive · ${escapeHtml(arrDateStr)}</div>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

  const displayFare = returnBundle?.combinedRoundTripFare || totalFareInr;

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RailRoad Boarding Card — ${escapeHtml(originLabel)} to ${escapeHtml(destinationLabel)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;600;700&family=Red+Hat+Display:wght@700;800&family=Spline+Sans+Mono:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: "Instrument Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #111827;
      margin: 0;
      padding: 28px;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 760px;
      margin: 0 auto;
      border: 1.5px solid #e4e4e7;
      border-radius: 20px;
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #09090b 0%, #111827 65%, #ea580c 100%);
      color: #ffffff;
      padding: 24px 26px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .brand {
      font-family: "Red Hat Display", sans-serif;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .brand span { color: #f97316; }
    .badge {
      display: inline-block;
      margin-top: 6px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      background: rgba(249, 115, 22, 0.22);
      border: 1px solid rgba(253, 186, 116, 0.45);
      color: #fdba74;
      padding: 4px 10px;
      border-radius: 999px;
    }
    .summary-strip {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      background: #f8f9fa;
      border-bottom: 1px solid #e4e4e7;
      padding: 14px 26px;
      gap: 12px;
    }
    .sum-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #71717a;
    }
    .sum-val {
      font-family: "Red Hat Display", sans-serif;
      font-size: 15px;
      font-weight: 800;
      color: #111827;
      margin-top: 2px;
    }
    .sum-fare {
      font-family: "Spline Sans Mono", monospace;
      color: #f97316;
    }
    .body { padding: 22px 26px; }
    .section-title {
      font-family: "Red Hat Display", sans-serif;
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #111827;
      margin: 0 0 12px 0;
    }
    .leg-card {
      border: 1px solid #e4e4e7;
      border-radius: 14px;
      padding: 14px 16px;
      margin-bottom: 12px;
      background: #ffffff;
    }
    .leg-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 6px;
    }
    .mode-badge {
      display: inline-block;
      font-family: "Spline Sans Mono", monospace;
      font-size: 10px;
      font-weight: 700;
      color: #ffffff;
      padding: 3px 8px;
      border-radius: 6px;
      margin-right: 8px;
    }
    .badge-black { background: #111827; border-left: 3px solid #f97316; }
    .badge-charcoal { background: #18181b; }
    .badge-orange { background: #f97316; }
    .operator {
      font-family: "Red Hat Display", sans-serif;
      font-size: 14px;
      font-weight: 700;
      color: #111827;
    }
    .leg-fare {
      font-family: "Spline Sans Mono", monospace;
      font-size: 14px;
      font-weight: 700;
      color: #f97316;
    }
    .leg-route { font-size: 12px; font-weight: 600; color: #3f3f46; margin-bottom: 10px; }
    .leg-times {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f8f9fa;
      border: 1px solid #f4f4f5;
      padding: 10px 14px;
      border-radius: 10px;
    }
    .time-big {
      font-family: "Spline Sans Mono", monospace;
      font-size: 16px;
      font-weight: 700;
      color: #111827;
    }
    .time-sub { font-size: 11px; color: #52525b; margin-top: 2px; }
    .dur-pill {
      font-family: "Spline Sans Mono", monospace;
      font-size: 11px;
      font-weight: 700;
      color: #c2410c;
      background: #fff7ed;
      border: 1px solid #fed7aa;
      padding: 4px 10px;
      border-radius: 999px;
    }
    .transfer-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      background: #fff7ed;
      border: 1px dashed #fdba74;
      color: #111827;
      padding: 9px 14px;
      border-radius: 10px;
      margin-bottom: 12px;
    }
    .transfer-pill {
      font-weight: 700;
      color: #059669;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      padding: 2px 8px;
      border-radius: 999px;
    }
    .footer {
      border-top: 1px solid #e4e4e7;
      background: #f8f9fa;
      padding: 12px 26px;
      font-size: 11px;
      color: #52525b;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { padding: 0; }
      .sheet { border: none; border-radius: 0; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">Rail<span>Road</span></div>
        <div class="badge">${escapeHtml(badge)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-family:'Red Hat Display',sans-serif;font-size:15px;font-weight:800;">${escapeHtml(originLabel)} &rarr; ${escapeHtml(destinationLabel)}</div>
        <div style="font-size:12px;color:#e4e4e7;margin-top:3px;">Travel Date: ${escapeHtml(formatReadableDate(travelDate))}</div>
      </div>
    </div>

    <div class="summary-strip">
      <div>
        <div class="sum-label">Journey Type</div>
        <div class="sum-val">${returnBundle ? 'Round-Trip Rescue Bundle' : 'One-Way Multi-Modal'}</div>
      </div>
      <div>
        <div class="sum-label">Outbound Duration</div>
        <div class="sum-val" style="font-family:'Spline Sans Mono',monospace;">${escapeHtml(formatDuration(totalDurationMinutes))}</div>
      </div>
      <div>
        <div class="sum-label">${returnBundle ? 'Combined Round-Trip Fare' : 'Est. Combined Fare'}</div>
        <div class="sum-val sum-fare">${
          Number(displayFare) > 0 ? `₹${Number(displayFare).toLocaleString('en-IN')}` : 'Live Fare'
        }</div>
      </div>
    </div>

    <div class="body">
      <h4 class="section-title">${returnBundle ? 'Outbound Journey Legs' : 'Boarding & Transfer Schedule'}</h4>
      ${renderLegsHtml(legs, legDates, travelDate)}

      ${
        returnBundle
          ? `
            <h4 class="section-title" style="margin-top:22px;color:#ea580c;">
              Return Journey Legs (${escapeHtml(formatReadableDate(returnBundle.travelDate))})
            </h4>
            ${renderLegsHtml(returnBundle.legs || [], [], returnBundle.travelDate)}
          `
          : ''
      }
    </div>

    <div class="footer">
      <span>Generated by RailRoad Multi-Modal Travel Rescue</span>
      <span>Verify gate &amp; platform numbers on operator portal before boarding</span>
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const printWin = window.open('', '_blank', 'width=860,height=920');
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  }
}