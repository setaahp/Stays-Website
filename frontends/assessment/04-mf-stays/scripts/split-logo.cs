using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

class Program {
  static bool IsBg(byte b, byte g, byte r, byte a) {
    if (a < 20) return true;
    return r > 235 && g > 233 && b > 230;
  }

  static void Extract(byte[] px, int stride, int w, int h, int y0, int y1, string path) {
    int minX = w, maxX = 0, top = h, bot = 0;
    for (int y = y0; y <= y1 && y < h; y++) {
      for (int x = 0; x < w; x++) {
        int i = y * stride + x * 4;
        if (!IsBg(px[i], px[i + 1], px[i + 2], px[i + 3])) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < top) top = y;
          if (y > bot) bot = y;
        }
      }
    }
    if (maxX < minX) return;
    int pad = 10;
    minX = Math.Max(0, minX - pad);
    maxX = Math.Min(w - 1, maxX + pad);
    top = Math.Max(0, top - pad);
    bot = Math.Min(h - 1, bot + pad);
    int cw = maxX - minX + 1, ch = bot - top + 1;
    using (var outBmp = new Bitmap(cw, ch, PixelFormat.Format32bppArgb)) {
      var od = outBmp.LockBits(new Rectangle(0, 0, cw, ch), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
      int os = Math.Abs(od.Stride);
      byte[] op = new byte[os * ch];
      for (int y = 0; y < ch; y++) {
        for (int x = 0; x < cw; x++) {
          int si = (top + y) * stride + (minX + x) * 4;
          int di = y * os + x * 4;
          if (IsBg(px[si], px[si + 1], px[si + 2], px[si + 3])) {
            op[di] = 0; op[di + 1] = 0; op[di + 2] = 0; op[di + 3] = 0;
          } else {
            op[di] = px[si]; op[di + 1] = px[si + 1]; op[di + 2] = px[si + 2]; op[di + 3] = 255;
          }
        }
      }
      Marshal.Copy(op, 0, od.Scan0, op.Length);
      outBmp.UnlockBits(od);
      if (File.Exists(path)) File.Delete(path);
      outBmp.Save(path, ImageFormat.Png);
      Console.WriteLine(path + " " + cw + "x" + ch);
    }
  }

  static void Main(string[] args) {
    string src = args[0], fullOut = args[1], markOut = args[2];
    byte[] bytes = File.ReadAllBytes(src);
    using (var ms = new MemoryStream(bytes))
    using (var srcBmp = new Bitmap(ms)) {
      int w = srcBmp.Width, h = srcBmp.Height;
      using (var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
        using (var gfx = Graphics.FromImage(bmp)) gfx.DrawImage(srcBmp, 0, 0, w, h);
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        int stride = Math.Abs(data.Stride);
        byte[] px = new byte[stride * h];
        Marshal.Copy(data.Scan0, px, 0, px.Length);
        bmp.UnlockBits(data);

        int minY = h, maxY = 0;
        bool[] rowHas = new bool[h];
        for (int y = 0; y < h; y++) {
          bool any = false;
          for (int x = 0; x < w; x++) {
            int i = y * stride + x * 4;
            if (!IsBg(px[i], px[i + 1], px[i + 2], px[i + 3])) { any = true; break; }
          }
          rowHas[y] = any;
          if (any) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
        }

        int gapStart = -1, gapEnd = -1, bestLen = 0, runStart = -1;
        for (int y = minY; y <= maxY; y++) {
          if (!rowHas[y]) {
            if (runStart < 0) runStart = y;
          } else if (runStart >= 0) {
            int len = y - runStart;
            if (len > bestLen) { bestLen = len; gapStart = runStart; gapEnd = y - 1; }
            runStart = -1;
          }
        }
        int splitY = gapStart >= 0 ? (gapStart + gapEnd) / 2 : h / 2;
        Console.WriteLine("splitY=" + splitY + " gap=" + gapStart + "-" + gapEnd);
        Extract(px, stride, w, h, minY, splitY, fullOut);
        Extract(px, stride, w, h, splitY + 1, maxY, markOut);
      }
    }
  }
}
