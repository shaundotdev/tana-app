from datetime import time

from sqlalchemy import Float, ForeignKey, Integer, String, Text, Time
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


class Route(Base):
    __tablename__ = "routes"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    color: Mapped[str] = mapped_column(String)
    geometry: Mapped[str] = mapped_column(Text)  # GeoJSON LineString, as text
    length_m: Mapped[float] = mapped_column(Float)
    headway_min: Mapped[int] = mapped_column(Integer)
    first_departure: Mapped[time] = mapped_column(Time)
    last_departure: Mapped[time] = mapped_column(Time)

    route_stops: Mapped[list["RouteStop"]] = relationship(
        back_populates="route", order_by="RouteStop.seq", cascade="all, delete-orphan"
    )
    trips: Mapped[list["Trip"]] = relationship(back_populates="route", cascade="all, delete-orphan")


class Stop(Base):
    __tablename__ = "stops"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String)
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)

    route_stops: Mapped[list["RouteStop"]] = relationship(back_populates="stop")


class RouteStop(Base):
    """A stop's position on a route. Outbound runs in seq order; inbound runs in reverse."""

    __tablename__ = "route_stops"

    route_id: Mapped[str] = mapped_column(ForeignKey("routes.id"), primary_key=True)
    seq: Mapped[int] = mapped_column(Integer, primary_key=True)
    stop_id: Mapped[str] = mapped_column(ForeignKey("stops.id"), index=True)
    dist_m: Mapped[float] = mapped_column(Float)  # distance along the route line from the first stop
    offset_min: Mapped[float] = mapped_column(Float)  # scheduled minutes from the first stop (outbound)

    route: Mapped[Route] = relationship(back_populates="route_stops")
    stop: Mapped[Stop] = relationship(back_populates="route_stops")


class Trip(Base):
    """One scheduled run from one end of a route to the other."""

    __tablename__ = "trips"

    id: Mapped[str] = mapped_column(String, primary_key=True)  # e.g. phakalane-gamecity-out-0600
    route_id: Mapped[str] = mapped_column(ForeignKey("routes.id"), index=True)
    direction: Mapped[str] = mapped_column(String)  # "outbound" | "inbound"
    start_time: Mapped[time] = mapped_column(Time)

    route: Mapped[Route] = relationship(back_populates="trips")
