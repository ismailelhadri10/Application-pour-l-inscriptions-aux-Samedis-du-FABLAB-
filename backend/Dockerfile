# Étape 1 : compilation avec Maven
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q -DskipTests package

# Étape 2 : image d'exécution légère (JRE seulement)
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --uid 1001 fablab
COPY --from=build /app/target/samedis-fablab-api.jar app.jar
USER fablab
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
