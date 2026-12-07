import React, { useState } from 'react';
import {
  Box, Container, Typography, Button, IconButton, Drawer,
  List, ListItemButton, ListItemText, Divider
} from '@mui/material';
import { Menu as MenuIcon, Close as CloseIcon } from '@mui/icons-material';
import mindsLogo from '../../assets/minds-logo.png';
import { PORTAL_COLORS } from './PublicPortalTheme';

const NAV_ITEMS = [
  { key: 'overview', label: 'Overview' },
  { key: 'ideas', label: 'Ideas' },
  { key: 'projects', label: 'R&D Projects' },
  { key: 'presentations', label: 'Presentations' },
];

const PublicHeader = ({ activeTab, onNavigate }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (key) => {
    setMobileOpen(false);
    onNavigate(key);
  };

  return (
    <Box
      component="header"
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 1100,
        bgcolor: PORTAL_COLORS.white,
        borderBottom: `1px solid ${PORTAL_COLORS.border}`,
      }}
    >
      <Container maxWidth="lg">
        <Box
          sx={{
            height: { xs: 68, md: 76 },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          {/* Left: Actual MINDScall Logo + Cube Highways Innovation Centre */}
          <Box
            onClick={() => handleNavClick('overview')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleNavClick('overview');
            }}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              cursor: 'pointer',
              minWidth: 0,
            }}
          >
            <Box
              component="img"
              src={mindsLogo}
              alt="MINDS — Cube Highways Innovation Centre"
              sx={{
                height: { xs: 36, sm: 44 },
                width: 'auto',
                objectFit: 'contain',
                display: 'block',
                flexShrink: 0,
              }}
            />
            <Divider
              orientation="vertical"
              flexItem
              sx={{
                borderColor: PORTAL_COLORS.border,
                height: 28,
                alignSelf: 'center',
                display: { xs: 'none', md: 'block' },
              }}
            />
            <Box sx={{ display: { xs: 'none', md: 'block' }, minWidth: 0 }}>
              <Typography
                sx={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: PORTAL_COLORS.deepGreen,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  lineHeight: 1.2,
                }}
              >
                Corporate R&amp;D Portal
              </Typography>
              <Typography
                sx={{
                  fontSize: '0.75rem',
                  color: PORTAL_COLORS.textSecondary,
                  lineHeight: 1.25,
                }}
                noWrap
              >
                Highway Infrastructure Innovation Showcase
              </Typography>
            </Box>
          </Box>

          {/* Right: Desktop Navigation */}
          <Box
            component="nav"
            aria-label="Primary portal navigation"
            sx={{
              display: { xs: 'none', md: 'flex' },
              alignItems: 'center',
              gap: 0.75,
            }}
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <Button
                  key={item.key}
                  onClick={() => handleNavClick(item.key)}
                  sx={{
                    px: 2,
                    py: 1,
                    borderRadius: '4px',
                    textTransform: 'none',
                    fontSize: '0.88rem',
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? PORTAL_COLORS.green : PORTAL_COLORS.textPrimary,
                    bgcolor: isActive ? PORTAL_COLORS.softGreenTint : 'transparent',
                    borderBottom: isActive
                      ? `2px solid ${PORTAL_COLORS.green}`
                      : '2px solid transparent',
                    '&:hover': {
                      bgcolor: PORTAL_COLORS.lightBg,
                      color: PORTAL_COLORS.deepGreen,
                    },
                  }}
                >
                  {item.label}
                </Button>
              );
            })}
          </Box>

          {/* Mobile Menu Trigger */}
          <IconButton
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            sx={{
              display: { xs: 'flex', md: 'none' },
              color: PORTAL_COLORS.deepGreen,
              border: `1px solid ${PORTAL_COLORS.border}`,
              borderRadius: '6px',
            }}
          >
            <MenuIcon />
          </IconButton>
        </Box>
      </Container>

      {/* Mobile Drawer */}
      <Drawer
        anchor="right"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        PaperProps={{ sx: { width: 270, bgcolor: PORTAL_COLORS.white } }}
      >
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: `1px solid ${PORTAL_COLORS.border}` }}>
          <Box component="img" src={mindsLogo} alt="MINDS" sx={{ height: 34, width: 'auto' }} />
          <IconButton size="small" onClick={() => setMobileOpen(false)} sx={{ color: PORTAL_COLORS.textPrimary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        <List sx={{ p: 1.5 }}>
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <ListItemButton
                key={item.key}
                onClick={() => handleNavClick(item.key)}
                sx={{
                  borderRadius: '6px',
                  mb: 0.5,
                  bgcolor: isActive ? PORTAL_COLORS.softGreenTint : 'transparent',
                  borderLeft: isActive ? `3px solid ${PORTAL_COLORS.green}` : '3px solid transparent',
                }}
              >
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    fontWeight: isActive ? 700 : 500,
                    fontSize: '0.92rem',
                    color: isActive ? PORTAL_COLORS.deepGreen : PORTAL_COLORS.textPrimary,
                  }}
                />
              </ListItemButton>
            );
          })}
        </List>
      </Drawer>
    </Box>
  );
};

export default PublicHeader;
