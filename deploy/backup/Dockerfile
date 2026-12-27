FROM postgres:17-alpine
RUN apk add --no-cache rclone
COPY *.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/*.sh
# Unhealthy when the last good backup is older than 26 hours
HEALTHCHECK --interval=5m --start-period=5m CMD [ -n "$(find /backups/last-success -mmin -1560 2>/dev/null)" ]
ENTRYPOINT []
CMD ["schedule.sh"]
