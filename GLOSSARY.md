# IP Checker

A free public page that answers quick network questions about the visitor, a domain or an IP address.

## Checks

**Check**:
One question the page answers on request; each Check takes one input (a domain or an IP address) and returns one result.
_Avoid_: Tool, feature, function

**Domain resolve**:
A Check that lists the IPv4 and IPv6 addresses a domain points to.
_Avoid_: DNS lookup, IP lookup

**SSL check**:
A Check that answers whether a domain's site can be reached over a certificate that verifies. Its result is Valid, Invalid or Unreachable.
_Avoid_: Certificate inspection, SSL validation

**Location lookup**:
A Check that tells where an IP address is: country, city and coordinates, whichever are known.
_Avoid_: Geolocation, IP lookup

**Your IP**:
The visitor's own public IP address, shown when the page opens.
_Avoid_: My IP, client IP

## SSL check results

**Valid**:
The site answered over a certificate that verifies.
_Avoid_: OK, secure

**Invalid**:
A certificate on the way to the site failed to verify: the site's own, or the one behind a CDN in front of it.
_Avoid_: Broken, insecure

**Unreachable**:
The check couldn't tell, because the domain doesn't resolve or the site didn't answer.
_Avoid_: Down, offline, error
