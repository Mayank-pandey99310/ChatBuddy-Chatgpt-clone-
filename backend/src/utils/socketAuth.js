function parseSocketCookieToken(cookieHeader = '') {
  const cookies = cookieHeader.split(';').map((cookie) => cookie.trim())

  for (const cookie of cookies) {
    const [key, ...valueParts] = cookie.split('=')
    if (key === 'token') {
      return decodeURIComponent(valueParts.join('='))
    }
  }

  return null
}

module.exports = { parseSocketCookieToken }
