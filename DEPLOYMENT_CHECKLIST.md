# Deployment Checklist

## Pre-Deployment Setup

### Google OAuth Configuration
- [ ] Create Google Cloud project
- [ ] Enable Google+ API
- [ ] Generate OAuth 2.0 credentials
- [ ] Add authorized redirect URIs
- [ ] Copy Client ID & Secret to .env

### Environment Configuration
- [ ] Copy .env.example to .env
- [ ] Set GOOGLE_CLIENT_ID
- [ ] Set GOOGLE_CLIENT_SECRET
- [ ] Generate secure JWT_SECRET (min 32 characters)
- [ ] Set FRONTEND_URL
- [ ] Set BACKEND_URL

### Database Preparation
- [ ] Ensure PostgreSQL 15+ available
- [ ] Create database user
- [ ] Set database password
- [ ] Run migrations
- [ ] Verify all tables created

### Redis Setup
- [ ] Ensure Redis 7+ available
- [ ] Test Redis connection
- [ ] Verify persistence enabled
- [ ] Configure memory limits

## Local Testing (Docker)

### Installation
- [ ] Install Docker Desktop
- [ ] Verify Docker is running
- [ ] Verify Docker Compose installed
- [ ] Clone/navigate to project
- [ ] Create .env file

### Startup
- [ ] Run `docker-compose up -d`
- [ ] Wait 60 seconds for services
- [ ] Check all containers running: `docker-compose ps`
- [ ] Verify logs: `docker-compose logs`

### Database Migration
- [ ] Run migrations: `docker-compose exec backend node db/migrations/run.js`
- [ ] Verify tables: `docker-compose exec postgres psql -U classroom_user -d classroom_db -c "\dt"`

### Testing
- [ ] Access frontend: http://localhost:3000
- [ ] Test Google login
- [ ] Create test course (as instructor)
- [ ] Create assignment
- [ ] Submit assignment (as student)
- [ ] Grade submission
- [ ] Check grades appear correctly

### Performance Testing
- [ ] Test cache: `docker-compose exec redis redis-cli`
- [ ] Monitor logs: `docker-compose logs -f`
- [ ] Load test: Send multiple requests
- [ ] Check response times < 200ms

## Production Deployment

### Security
- [ ] Generate strong JWT_SECRET (32+ chars)
- [ ] Use HTTPS/TLS certificates
- [ ] Configure Nginx SSL (uncomment in nginx.conf)
- [ ] Enable CORS only for allowed origins
- [ ] Use strong database password
- [ ] Rotate secrets regularly
- [ ] Set up WAF (Web Application Firewall)
- [ ] Configure DDoS protection

### Performance
- [ ] Set up PostgreSQL backups
- [ ] Configure Redis persistence
- [ ] Set resource limits in docker-compose
- [ ] Monitor application performance
- [ ] Set up APM (Application Performance Monitoring)
- [ ] Configure log aggregation (ELK Stack)

### Deployment Platform

#### For AWS
- [ ] Set up ECS cluster
- [ ] Create RDS PostgreSQL instance
- [ ] Create ElastiCache for Redis
- [ ] Set up Application Load Balancer
- [ ] Configure auto-scaling
- [ ] Set up CloudWatch monitoring
- [ ] Configure backup & disaster recovery

#### For Azure
- [ ] Create Container Registry
- [ ] Deploy to App Service/AKS
- [ ] Set up Azure Database for PostgreSQL
- [ ] Configure Azure Cache for Redis
- [ ] Set up Application Gateway
- [ ] Configure Azure Monitor
- [ ] Set up backups

#### For DigitalOcean
- [ ] Create app platform or VPS
- [ ] Set up managed PostgreSQL database
- [ ] Set up managed Redis
- [ ] Configure health checks
- [ ] Set up backups
- [ ] Configure monitoring

#### For Heroku
- [ ] Create Heroku app
- [ ] Add PostgreSQL add-on
- [ ] Add Redis add-on
- [ ] Configure environment variables
- [ ] Deploy from git
- [ ] Set up auto-deploy on push

### DNS & CDN
- [ ] Set up domain name
- [ ] Configure DNS records
- [ ] Set up SSL certificate (Let's Encrypt)
- [ ] Configure CDN for static assets
- [ ] Test HTTPS connection
- [ ] Verify redirect HTTP → HTTPS

### Monitoring & Alerting
- [ ] Set up application monitoring
- [ ] Configure error tracking (Sentry)
- [ ] Set up performance monitoring
- [ ] Configure alerts for:
  - [ ] High error rate
  - [ ] Slow response times
  - [ ] Database connection issues
  - [ ] Redis connection issues
  - [ ] High CPU/memory usage
  - [ ] Disk space low

### Backups & Recovery
- [ ] Automated PostgreSQL backups
- [ ] Redis persistence enabled
- [ ] Test backup restoration
- [ ] Document recovery procedure
- [ ] Set backup retention policy
- [ ] Store backups off-site

### Email Configuration (Optional)
- [ ] Set up email service (SendGrid/Gmail)
- [ ] Update SMTP credentials in .env
- [ ] Test email notifications
- [ ] Configure email templates

### Application Testing

#### Functionality
- [ ] All authentication flows work
- [ ] Course creation/enrollment works
- [ ] Assignment submission works
- [ ] Grading system works
- [ ] Announcements work
- [ ] Feed/messages work
- [ ] Notifications work

#### Performance
- [ ] Response time < 200ms
- [ ] Can handle 1000+ concurrent users
- [ ] Cache hit ratio > 80%
- [ ] Database queries optimized
- [ ] No memory leaks

#### Security
- [ ] No SQL injection vulnerabilities
- [ ] No XSS vulnerabilities
- [ ] CORS properly configured
- [ ] Rate limiting working
- [ ] Authentication tokens secure
- [ ] Passwords properly hashed
- [ ] Sensitive data encrypted

#### Browser Compatibility
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Edge (latest)
- [ ] Mobile browsers

### Documentation
- [ ] Update README with prod URL
- [ ] Document deployment process
- [ ] Create runbook for common issues
- [ ] Document scaling procedures
- [ ] Create disaster recovery plan
- [ ] Document API versioning

### Post-Deployment

### Monitoring (First Week)
- [ ] Daily check of error logs
- [ ] Monitor performance metrics
- [ ] Check user feedback
- [ ] Monitor database size growth
- [ ] Monitor cache hit ratios

### Ongoing Maintenance
- [ ] Weekly backups verification
- [ ] Monthly security updates
- [ ] Quarterly performance review
- [ ] User feedback review
- [ ] Update dependencies regularly

### User Communication
- [ ] Send launch announcement
- [ ] Create user guides
- [ ] Set up support channels
- [ ] Document known issues
- [ ] Create FAQ section
- [ ] Set up feedback mechanism

## Rollback Plan

In case of issues:

1. Keep previous version deployed
2. Monitor error rates closely
3. If issues critical:
   - Switch load balancer to previous version
   - Restore database from backup
   - Clear Redis cache
   - Notify users

4. Investigate issue
5. Fix and re-test
6. Re-deploy once verified

## Scaling Plan (If Needed)

### Horizontal Scaling
1. Add more backend instances
2. Update load balancer configuration
3. Test with increased load

### Database Scaling
1. Implement read replicas
2. Enable write scaling
3. Monitor query performance

### Cache Scaling
1. Set up Redis cluster
2. Implement Redis Sentinel for HA
3. Monitor memory usage

### Infrastructure Scaling
1. Increase server resources
2. Add regional redundancy
3. Implement disaster recovery

## Compliance & Legal

- [ ] GDPR compliance reviewed
- [ ] Terms of Service prepared
- [ ] Privacy Policy created
- [ ] Data retention policy set
- [ ] Compliance audit completed
- [ ] Legal review done

## Final Checklist

- [ ] All items above completed
- [ ] Team trained on deployment
- [ ] Deployment procedure documented
- [ ] Rollback procedure tested
- [ ] Monitoring alerts configured
- [ ] Support team ready
- [ ] Launch date set
- [ ] Users notified
- [ ] Go-live!

---

**Status**: Ready for deployment? ✓ Check all items above

**Deployment Date**: _______________

**Deployed By**: _______________

**Sign-Off**: _______________

---

For questions, refer to:
- COMPLETE_GUIDE.md
- API_DOCS.md
- PROJECT_SUMMARY.md
