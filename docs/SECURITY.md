# Security Guidelines for Noteline

## Production Deployment Recommendations

### 1. External Dependencies (CRITICAL)

**Current State**: JavaScript dependencies are loaded from esm.sh CDN without SRI verification.

**Recommended Actions**:
- Bundle all dependencies locally using a build tool (Vite, Webpack, Rollup)
- Use npm/yarn package management with lock files
- Implement dependency scanning tools (npm audit, Snyk, Dependabot)
- If using CDN, pin exact versions and verify checksums

**Steps to bundle locally**:
```bash
# Install dependencies
npm install @tiptap/core@2.1.13 @tiptap/starter-kit@2.1.13 \
  @tiptap/extension-bubble-menu@2.1.13 @tiptap/extension-focus@2.1.13 \
  @tiptap/extension-link@2.1.13 tiptap-markdown@0.8.2

# Use a bundler (e.g., Vite)
npm install -D vite
npx vite build
```

### 2. HTTPS Configuration (CRITICAL)

**Action Required**: Ensure the application is deployed with HTTPS enabled.

The application automatically enables secure session cookies when HTTPS is detected. Verify that:
- SSL/TLS certificates are properly configured
- HTTP traffic is redirected to HTTPS
- HSTS header is enabled at the web server level (Nginx/Apache)

**Nginx example**:
```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

### 3. Database Security

**Recommended Actions**:
- Use strong, unique database credentials
- Restrict database access to localhost or specific IPs
- Enable database query logging for audit trails
- Regularly backup the database with encrypted backups
- Apply all database migrations by running `php bin/update.php`

### 4. Session Security

**Current Implementation**:
✅ Session fixation protection (session regeneration on login)
✅ HTTPOnly and SameSite=Strict cookies
✅ Automatic secure flag for HTTPS connections

**Verify Configuration**:
- Check that `session.cookie_lifetime` matches your security requirements
- Consider implementing session timeout warnings in the UI

### 5. Rate Limiting

**Current Implementation**:
✅ 5 login attempts per 15 minutes per email
✅ Applies to both code request and verification

**Monitoring**:
- Monitor the `rate_limits` table for unusual patterns
- Consider adding IP-based rate limiting for additional protection

### 6. Content Security Policy

**Current Implementation**:
✅ CSP header restricts script sources to self and esm.sh
✅ Additional security headers (X-Frame-Options, X-Content-Type-Options, etc.)

**Review Regularly**:
- Update CSP when adding new external resources
- Use CSP reporting to detect violations

### 7. CSRF Protection

**Current Implementation**:
✅ CSRF tokens on all state-changing operations
✅ Token validation on POST/PUT/DELETE requests

**Verify**:
- CSRF tokens are properly rotated on login
- Tokens are transmitted via headers (not URL parameters)

### 8. Security Logging

**Current Implementation**:
✅ Failed login attempts logged
✅ Rate limit violations logged
✅ Database errors logged (without exposing details to users)

**Recommended Additions**:
- Centralized logging system (ELK, Splunk, CloudWatch)
- Alerts for suspicious patterns
- Regular log review and retention policies

## Security Checklist for Deployment

- [ ] Bundle JavaScript dependencies locally
- [ ] Enable HTTPS with valid SSL certificate
- [ ] Configure HSTS header at web server level
- [ ] Set strong database credentials
- [ ] Apply all database migrations: `php bin/update.php`
- [ ] Configure error logging destination (file/syslog/cloud)
- [ ] Set up automated database backups
- [ ] Configure firewall rules (only allow HTTP/HTTPS ports)
- [ ] Implement monitoring and alerting
- [ ] Review and test all security configurations
- [ ] Document incident response procedures
- [ ] Schedule regular security audits

## Security Updates

When updating dependencies:
1. Review changelogs for security fixes
2. Test in staging environment
3. Update version pins in code
4. Monitor for breaking changes

## Reporting Security Issues

If you discover a security vulnerability, please report it to the application administrator immediately. Do not disclose publicly until a fix is available.

## Regular Maintenance

- Review security logs: Weekly
- Update dependencies: Monthly
- Security audit: Quarterly
- Penetration testing: Annually (or after major changes)

