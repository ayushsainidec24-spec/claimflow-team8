#!/bin/sh
set -e

if [ -n "$SPRING_DATASOURCE_URL" ]; then
  case "$SPRING_DATASOURCE_URL" in
    postgres://*|postgresql://*)
      stripped="${SPRING_DATASOURCE_URL#postgres://}"
      stripped="${stripped#postgresql://}"
      # Drop embedded user:password@ when SPRING_DATASOURCE_USERNAME/PASSWORD are provided separately.
      case "$stripped" in
        *@*) stripped="${stripped#*@}" ;;
      esac
      export SPRING_DATASOURCE_URL="jdbc:postgresql://${stripped}"
      ;;
  esac
fi

exec java -jar /app/app.jar
