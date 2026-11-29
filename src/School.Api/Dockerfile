FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY ["src/School.Domain/School.Domain.csproj", "src/School.Domain/"]
COPY ["src/School.Application/School.Application.csproj", "src/School.Application/"]
COPY ["src/School.Infrastructure/School.Infrastructure.csproj", "src/School.Infrastructure/"]
COPY ["src/School.Api/School.Api.csproj", "src/School.Api/"]
RUN dotnet restore "src/School.Api/School.Api.csproj"

COPY src/School.Domain/ src/School.Domain/
COPY src/School.Application/ src/School.Application/
COPY src/School.Infrastructure/ src/School.Infrastructure/
COPY src/School.Api/ src/School.Api/

WORKDIR /src/src/School.Api
RUN dotnet publish "School.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS runtime
WORKDIR /app
RUN mkdir -p /app/data

COPY --from=build /app/publish .

ENV ASPNETCORE_URLS=http://+:5000
ENV DatabaseProvider=Sqlite
ENV ConnectionStrings__SqliteConnection="Data Source=/app/data/school_dev.db"

EXPOSE 5000
VOLUME ["/app/data"]

ENTRYPOINT ["dotnet", "School.Api.dll"]
