$ErrorActionPreference = "Stop"
$API = "http://localhost:4013/api/v1/stays"
$tmpdir = Join-Path $env:TEMP "stays-e2e"
New-Item -ItemType Directory -Force -Path $tmpdir | Out-Null

function Post-Json($url, $bodyObj, $token) {
  $bodyFile = Join-Path $tmpdir "body.json"
  $bodyObj | ConvertTo-Json -Compress | Set-Content -Path $bodyFile -Encoding UTF8
  $args = @("-s", "-X", "POST", $url, "-H", "Content-Type: application/json")
  if ($token) { $args += @("-H", "Authorization: Bearer $token") }
  $args += @("-d", "@$bodyFile")
  curl.exe @args
}

function Get-Auth($url, $token) {
  curl.exe -s $url -H "Authorization: Bearer $token"
}

Write-Output "=== STEP 1: GUEST LOGIN ==="
$loginJson = Post-Json "$API/auth/login" @{ login = "guest@stays.demo"; password = "stays-demo1" } $null
Write-Output $loginJson
$login = $loginJson | ConvertFrom-Json
if (-not $login.ok) { throw "Guest login failed" }
$guestToken = $login.token
$guestId = $login.user.id

Write-Output ""
Write-Output "=== STEP 2: FIND BOOKING ==="
$mineJson = Get-Auth "$API/bookings/mine" $guestToken
Write-Output $mineJson
$mine = $mineJson | ConvertFrom-Json
$booking = $null
if ($mine.data -and $mine.data.Count -gt 0) {
  foreach ($b in $mine.data) {
    if ($b.booking_kind -ne "service") { $booking = $b; break }
  }
  if (-not $booking) { $booking = $mine.data[0] }
}
if (-not $booking) {
  Write-Output "No booking found - creating one..."
  $listingsJson = curl.exe -s "$API/listings?limit=5"
  Write-Output "Listings: $listingsJson"
  $listings = $listingsJson | ConvertFrom-Json
  $listing = $listings.data[0]
  $ci = (Get-Date).AddDays(1).ToString("yyyy-MM-dd")
  $co = (Get-Date).AddDays(3).ToString("yyyy-MM-dd")
  $createJson = Post-Json "$API/bookings" @{
    listing_id = $listing.id
    check_in = $ci
    check_out = $co
    guests = 2
  } $guestToken
  Write-Output "Create booking: $createJson"
  $created = $createJson | ConvertFrom-Json
  $booking = $created.data
}
$bookingId = $booking.id
$checkOut = $booking.check_out
Write-Output "Using booking id=$bookingId check_out=$checkOut status=$($booking.status)"

Write-Output ""
Write-Output "=== STEP 3: FORCE COMPLETE ==="
$fcJson = Post-Json "$API/dev/bookings/$bookingId/force-complete" @{} $guestToken
Write-Output $fcJson
$fc = $fcJson | ConvertFrom-Json

if (-not $fc.meta.review_eligible) {
  Write-Output ""
  Write-Output "=== STEP 5: BACKDATE check_out (review_eligible=false) ==="
  $pastIn = (Get-Date).AddDays(-7).ToString("yyyy-MM-dd")
  $pastOut = (Get-Date).AddDays(-5).ToString("yyyy-MM-dd")
  $bdJson = Post-Json "$API/dev/bookings/$bookingId/backdate-stay" @{
    check_in = $pastIn
    check_out = $pastOut
  } $guestToken
  Write-Output $bdJson

  Write-Output ""
  Write-Output "=== STEP 5b: RE-CHECK review eligibility via force-complete ==="
  $fc2Json = Post-Json "$API/dev/bookings/$bookingId/force-complete" @{} $guestToken
  Write-Output $fc2Json
  $fc = $fc2Json | ConvertFrom-Json
}

Write-Output ""
Write-Output "=== STEP 6: GUEST LISTING REVIEW (POST /reviews) ==="
$guestReviewJson = Post-Json "$API/reviews" @{
  booking_id = [int]$bookingId
  rating = 5
  comment = "Great stay for E2E test, everything was clean and well described."
  categories = @{
    cleanliness = 5
    accuracy = 5
    communication = 5
    location = 5
    check_in = 5
    value = 5
  }
} $guestToken
Write-Output $guestReviewJson

Write-Output ""
Write-Output "=== STEP 7: HOST REVIEW OF GUEST (POST /reviews/guest) ==="
$hostAuthJson = Post-Json "$API/auth/login" @{ login = "host@stays.demo"; password = "stays-demo1" } $null
Write-Output "Host login: $hostAuthJson"
$hostAuth = $hostAuthJson | ConvertFrom-Json
$hostAuthToken = $hostAuth.token
$hostReviewJson = Post-Json "$API/reviews/guest" @{
  booking_id = [int]$bookingId
  rating = 5
  comment = "Excellent guest, respectful and left the place tidy."
  categories = @{
    cleanliness = 5
    communication = 5
    respect_house_rules = 5
  }
} $hostAuthToken
Write-Output $hostReviewJson
