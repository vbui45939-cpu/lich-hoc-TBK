import {
  WEEKDAY_FULL_LABELS,
  formatISODate,
  formatShortDate,
  timeToMinutes,
} from './scheduleEngine';
import type { ScheduleEvent, ShareViewOptions } from '../types/schedule';

interface RenderWeeklyPngOptions {
  events: ScheduleEvent[];
  weekDates: Date[];
  rangeLabel: string;
  roleLabel: string;
  shareOptions: ShareViewOptions;
  isDarkTheme?: boolean;
  accentHex?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        let tail = words.slice(i).join(' ');
        while (tail.length > 1 && ctx.measureText(`${tail}…`).width > maxWidth) {
          tail = tail.slice(0, -1);
        }
        lines.push(`${tail}…`);
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Renders a crisp, clean read-only weekly timetable PNG using HTML5 Canvas.
 * Avoids html2canvas incompatibilities with Tailwind v4 color-mix/oklch tokens.
 */
export async function exportWeeklySharePng(
  options: RenderWeeklyPngOptions
): Promise<{ ok: boolean; filename?: string; error?: string }> {
  try {
    const {
      events,
      weekDates,
      rangeLabel,
      roleLabel,
      shareOptions,
      isDarkTheme = false,
      accentHex = '#1d4ed8',
    } = options;

    const START_HOUR = 6;
    const END_HOUR = 22;
    const HOUR_HEIGHT = 54;
    const HEADER_TOP = 92;
    const DAY_HEADER_H = 56;
    const AXIS_W = 74;
    const COL_W = 192;
    const PADDING = 28;
    const FOOTER_H = 42;

    const gridW = AXIS_W + COL_W * 7;
    const gridH = (END_HOUR - START_HOUR) * HOUR_HEIGHT;
    const totalW = PADDING * 2 + gridW;
    const totalH = HEADER_TOP + DAY_HEADER_H + gridH + FOOTER_H + PADDING;

    const dpr = Math.min(2, window.devicePixelRatio || 1.5);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalW * dpr);
    canvas.height = Math.round(totalH * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, error: 'Trình duyệt không hỗ trợ tạo ảnh PNG từ Canvas.' };
    }
    ctx.scale(dpr, dpr);

    const dark = shareOptions.keepBackgroundAndGlass && isDarkTheme;
    const bgCanvas = dark ? '#0f172a' : '#f8fafc';
    const surface = dark ? 'rgba(30, 41, 59, 0.88)' : '#ffffff';
    const border = dark ? 'rgba(148, 163, 184, 0.28)' : '#e2e8f0';
    const gridLine = dark ? 'rgba(148, 163, 184, 0.14)' : '#eef2f6';
    const textMain = dark ? '#f1f5f9' : '#0f172a';
    const textMuted = dark ? '#94a3b8' : '#64748b';

    // Background fill (gradient if keepBackgroundAndGlass enabled)
    if (shareOptions.keepBackgroundAndGlass) {
      const grad = ctx.createLinearGradient(0, 0, totalW, totalH);
      if (dark) {
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.55, '#1e1b4b');
        grad.addColorStop(1, '#0b1120');
      } else {
        grad.addColorStop(0, '#eef6ff');
        grad.addColorStop(0.5, '#fffdf7');
        grad.addColorStop(1, '#f0f7ff');
      }
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = bgCanvas;
    }
    ctx.fillRect(0, 0, totalW, totalH);

    // Title Header
    ctx.fillStyle = textMain;
    ctx.font = '700 26px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`THỜI KHÓA BIỂU TUẦN (${rangeLabel})`, PADDING, PADDING + 26);

    ctx.fillStyle = textMuted;
    ctx.font = '500 13px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(
      `LịchHọc · ${roleLabel} · Bản chia sẻ chỉ xem (đã ẩn học phí & ghi chú riêng)`,
      PADDING,
      PADDING + 48
    );

    // Outer Grid Card
    const gridX = PADDING;
    const gridY = HEADER_TOP;
    drawRoundedRect(ctx, gridX, gridY, gridW, DAY_HEADER_H + gridH, 16);
    ctx.fillStyle = surface;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Clip inside grid card for inner bands
    ctx.save();
    drawRoundedRect(ctx, gridX, gridY, gridW, DAY_HEADER_H + gridH, 16);
    ctx.clip();

    // Day Header row fill
    ctx.fillStyle = dark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc';
    ctx.fillRect(gridX, gridY, gridW, DAY_HEADER_H);

    // Axis Header Label
    ctx.fillStyle = textMuted;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('06–22h', gridX + AXIS_W / 2, gridY + DAY_HEADER_H / 2 + 4);

    // Column headers + vertical borders
    const weekSet = new Set(weekDates.map((d) => formatISODate(d)));
    const filteredEvents = events.filter((ev) => {
      if (!weekSet.has(ev.date)) return false;
      if (!shareOptions.includeCancelled && ev.sessionAttendance === 'cancelled') return false;
      return true;
    });

    weekDates.forEach((date, idx) => {
      const colX = gridX + AXIS_W + idx * COL_W;
      const iso = formatISODate(date);
      const dayEvents = filteredEvents.filter((e) => e.date === iso);

      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(colX, gridY);
      ctx.lineTo(colX, gridY + DAY_HEADER_H + gridH);
      ctx.stroke();

      ctx.fillStyle = textMain;
      ctx.font = '700 12.5px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${WEEKDAY_FULL_LABELS[idx].toUpperCase()} (${formatShortDate(date)})`,
        colX + COL_W / 2,
        gridY + 24
      );
      ctx.fillStyle = textMuted;
      ctx.font = '500 11px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(
        dayEvents.length > 0 ? `${dayEvents.length} buổi` : 'Trống',
        colX + COL_W / 2,
        gridY + 42
      );
    });

    // Header bottom divider
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gridX, gridY + DAY_HEADER_H);
    ctx.lineTo(gridX + gridW, gridY + DAY_HEADER_H);
    ctx.stroke();

    // Horizontal hour lines & axis labels
    for (let h = START_HOUR; h <= END_HOUR; h += 1) {
      const y = gridY + DAY_HEADER_H + (h - START_HOUR) * HOUR_HEIGHT;
      if (h > START_HOUR && h < END_HOUR) {
        ctx.strokeStyle = gridLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gridX + AXIS_W, y);
        ctx.lineTo(gridX + gridW, y);
        ctx.stroke();
      }
      if (h < END_HOUR) {
        ctx.fillStyle = textMuted;
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${String(h).padStart(2, '0')}:00`, gridX + AXIS_W - 10, y + 14);
      }
    }

    // Event Cards
    ctx.textAlign = 'left';
    weekDates.forEach((date, idx) => {
      const iso = formatISODate(date);
      const colX = gridX + AXIS_W + idx * COL_W;
      const dayEvents = filteredEvents
        .filter((e) => e.date === iso)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));

      for (const ev of dayEvents) {
        const startMins = Math.max(START_HOUR * 60, timeToMinutes(ev.startTime));
        const endMins = Math.min(END_HOUR * 60, timeToMinutes(ev.endTime));
        if (endMins <= startMins) continue;

        const y = gridY + DAY_HEADER_H + ((startMins - START_HOUR * 60) / 60) * HOUR_HEIGHT + 2;
        const h = Math.max(28, ((endMins - startMins) / 60) * HOUR_HEIGHT - 4);
        const x = colX + 6;
        const w = COL_W - 12;

        const isStudy = ev.layer === 'study_block';
        const isCancelled = ev.sessionAttendance === 'cancelled';

        const cardFill = isCancelled
          ? dark
            ? 'rgba(136, 19, 55, 0.5)'
            : '#fff1f2'
          : isStudy
          ? dark
            ? 'rgba(88, 28, 135, 0.55)'
            : '#fef9e7'
          : ev.customColor && /^#[0-9a-fA-F]{6}$/.test(ev.customColor)
          ? ev.customColor
          : dark
          ? 'rgba(30, 58, 138, 0.58)'
          : '#eff6ff';

        const cardStroke = isCancelled
          ? '#fb7185'
          : isStudy
          ? '#eab308'
          : accentHex;

        drawRoundedRect(ctx, x, y, w, h, 10);
        ctx.fillStyle = cardFill;
        ctx.fill();
        ctx.strokeStyle = cardStroke;
        ctx.lineWidth = isStudy ? 1.5 : 1.2;
        if (isStudy) ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Left accent strip for class sessions
        if (!isStudy) {
          drawRoundedRect(ctx, x, y, 4, h, 4);
          ctx.fillStyle = cardStroke;
          ctx.fill();
        }

        const innerX = x + 10;
        const innerW = w - 18;
        let cursorY = y + 14;

        ctx.fillStyle = dark ? '#cbd5e1' : '#475569';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(
          `${ev.startTime}–${ev.endTime}${isCancelled ? ' · Đã hủy' : ''}`,
          innerX,
          cursorY
        );
        cursorY += 14;

        const displayTitle = shareOptions.showClassOrTeacher
          ? ev.title
          : isStudy
          ? 'Tự học'
          : ev.subject || 'Buổi học';
        ctx.fillStyle = dark ? '#f8fafc' : '#0f172a';
        ctx.font = '700 11.5px "Be Vietnam Pro", system-ui, sans-serif';
        const titleLines = wrapTextLines(ctx, displayTitle, innerW, h >= 68 ? 2 : 1);
        for (const line of titleLines) {
          if (cursorY > y + h - 6) break;
          ctx.fillText(line, innerX, cursorY);
          cursorY += 14;
        }

        if (shareOptions.showClassOrTeacher && ev.location && cursorY <= y + h - 10) {
          ctx.fillStyle = dark ? '#cbd5e1' : '#475569';
          ctx.font = '500 10px "Be Vietnam Pro", system-ui, sans-serif';
          const locLines = wrapTextLines(ctx, ev.location, innerW, 1);
          if (locLines[0]) {
            ctx.fillText(locLines[0], innerX, cursorY);
            cursorY += 13;
          }
        }

        if (shareOptions.showHomeworkAndGoal && cursorY <= y + h - 10) {
          const note =
            ev.homework?.trim()
              ? `BT: ${ev.homework.trim()}`
              : isStudy && ev.goal?.trim()
              ? `MT: ${ev.goal.trim()}`
              : '';
          if (note) {
            ctx.fillStyle = dark ? '#fde68a' : '#92400e';
            ctx.font = '500 9.5px "Be Vietnam Pro", system-ui, sans-serif';
            const noteLines = wrapTextLines(ctx, note, innerW, 1);
            if (noteLines[0]) {
              ctx.fillText(noteLines[0], innerX, cursorY);
            }
          }
        }
      }
    });

    ctx.restore();

    // Footer line
    const footerY = totalH - PADDING - 6;
    ctx.fillStyle = textMuted;
    ctx.font = '500 11px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `Xuất lúc ${new Date().toLocaleString('vi-VN')} · Tổng cộng ${filteredEvents.length} buổi`,
      PADDING,
      footerY
    );

    const filename = `tkb-tuan-${formatISODate(weekDates[0])}.png`;
    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );

    if (!blob) {
      return {
        ok: false,
        error: 'Trình duyệt không cho phép xuất ảnh PNG từ lưới lịch. Bạn có thể chụp màn hình trực tiếp.',
      };
    }

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);

    return { ok: true, filename };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Không thể chụp ảnh lịch: ${err.message}`
          : 'Trình duyệt chặn chụp DOM/Canvas. Bạn có thể dùng nút Copy gửi Zalo thay thế.',
    };
  }
}
